import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const contentSource = fs.readFileSync(path.resolve('dist/content.js'), 'utf8');
const bibleBooksSource = fs.readFileSync(path.resolve('dist/bible-books.js'), 'utf8');
const appSource = fs.readFileSync(path.resolve('dist/app.js'), 'utf8');

function loadApp(initialState = null) {
  const store = new Map();
  if (initialState) {
    store.set('mana-progress-v1', JSON.stringify(initialState));
  }
  const noop = () => {};
  const el = () => ({
    textContent: '',
    innerHTML: '',
    value: '',
    hidden: false,
    classList: { toggle: noop, add: noop, remove: noop },
    setAttribute: noop,
    removeAttribute: noop,
    addEventListener: noop,
    showModal: noop,
    close: noop,
  });
  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Array,
    Object,
    String,
    Number,
    crypto: {
      randomUUID: () => '00000000-0000-4000-8000-000000000000',
      getRandomValues: (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = (i * 37 + 11) % 256; return arr; },
    },
    Uint8Array,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    document: {
      querySelector: el,
      querySelectorAll: () => [],
      addEventListener: noop,
    },
    window: { addEventListener: noop },
    location: { hash: '' },
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(
    `${contentSource}\n${bibleBooksSource}\n${appSource}\nthis.__app = { dateKey, dayBefore, streak, bestStreak, unlocked, nextLesson, getAchievements, getDevotionalStats, emptyAnswer, answerReady, answerRight, questionBank, QUESTION_VIEWS, state, LESSONS, UNITS, BIBLE_BOOKS };`,
    sandbox
  );
  return sandbox.__app;
}

test('dateKey and dayBefore handle month and year boundaries', () => {
  const { dateKey, dayBefore } = loadApp();
  assert.equal(dateKey(new Date('2026-01-01T12:00:00')), '2026-01-01');
  assert.equal(dayBefore('2026-01-01'), '2025-12-31');
  assert.equal(dayBefore('2026-03-01'), '2026-02-28');
});

test('streak and bestStreak calculate consecutive study days', () => {
  const { dateKey, dayBefore, streak, bestStreak } = loadApp();
  const today = dateKey();
  const yesterday = dayBefore(today);
  const twoDaysAgo = dayBefore(yesterday);

  const appWithStreak = loadApp({
    completed: ['criacao'],
    history: {
      [today]: 1,
      [yesterday]: 2,
      [twoDaysAgo]: 1,
      '2025-01-10': 1,
      '2025-01-11': 1,
      '2025-01-12': 1,
      '2025-01-13': 1,
    },
    mistakes: [],
    goal: 1,
  });

  assert.equal(appWithStreak.streak(), 3);
  assert.equal(appWithStreak.bestStreak(), 4);
});

test('unlocked and nextLesson follow linear lesson progression', () => {
  const app0 = loadApp();
  assert.equal(app0.unlocked(0), true);
  assert.equal(app0.unlocked(1), false);
  assert.equal(app0.nextLesson().id, 'criacao');

  const app1 = loadApp({
    completed: ['criacao'],
    history: {},
    mistakes: [],
    goal: 1,
  });
  assert.equal(app1.unlocked(1), true);
  assert.equal(app1.unlocked(2), false);
  assert.equal(app1.nextLesson().id, 'jardim');
});

test('getAchievements tracks dynamic lesson and unit totals', () => {
  const app = loadApp({
    completed: ['criacao', 'jardim', 'noe'],
    history: {},
    mistakes: [],
    xp: 350,
    goal: 1,
  });
  const badges = app.getAchievements();
  const fullTrail = badges.find((b) => b[1] === 'Trilha completa');
  const unitsBadge = badges.find((b) => b[1] === 'Unidades concluídas');
  assert.ok(fullTrail);
  assert.equal(fullTrail[3], false);
  assert.equal(fullTrail[4], `3 / ${app.LESSONS.length} lições`);
  assert.ok(unitsBadge);
  assert.equal(unitsBadge[4], `1 / ${app.UNITS.length} unidades`);
});

test('getDevotionalStats and book achievements count completed books', () => {
  const app = loadApp({
    completed: [],
    history: {},
    mistakes: [],
    devotionals: {
      'ob:1': { note: 'Leitura de Obadias', translation: 'NVI', date: '2026-12-11' },
      'sl:23': { note: 'O Senhor é o meu pastor', translation: 'NVI', date: '2026-12-11' },
    },
    goal: 1,
  });
  const stats = app.getDevotionalStats();
  assert.equal(stats.completedBooks, 1);
  assert.equal(stats.startedBooks, 2);
  assert.equal(stats.totalChaptersDone, 2);

  const badges = app.getAchievements();
  const bookBadge = badges.find((b) => b[1] === 'Livro concluído');
  const primeBadge = badges.find((b) => b[1] === 'Toda a Escritura (Prime)');
  assert.equal(bookBadge[3], true);
  assert.equal(primeBadge[3], false);
  assert.equal(primeBadge[4], '2 / 66 livros');
});

test('progresso antigo com líder por nome é descartado e ganha segredo de sincronização', () => {
  const app = loadApp({ completed: [], history: {}, leader: 'Pr. João', name: 'Ana' });
  assert.equal(app.state.leaderCode, '');
  assert.equal(app.state.leader, undefined);
  assert.match(app.state.syncSecret, /^[0-9a-f]{64}$/);
  const kept = loadApp({ completed: [], history: {}, leaderCode: 'ABCD2345', leaderName: 'Pr. João', syncSecret: 'a'.repeat(64) });
  assert.equal(kept.state.leaderCode, 'ABCD2345');
  assert.equal(kept.state.syncSecret, 'a'.repeat(64));
  const invalid = loadApp({ completed: [], history: {}, leaderCode: 'ABCD1234', syncSecret: 'xyz' });
  assert.equal(invalid.state.leaderCode, '');
  assert.match(invalid.state.syncSecret, /^[0-9a-f]{64}$/);
});

test('cada tipo de pergunta só libera a verificação quando completo e reconhece o acerto', () => {
  const app = loadApp();
  const choice = { type: 'choice', options: ['a', 'b', 'c'], answer: 1 };
  const order = { type: 'order', words: ['a', 'b', 'c'] };
  const match = { type: 'match', pairs: [['1', 'a'], ['2', 'b'], ['3', 'c']] };
  const check = (question, answer) => {
    const s = { ...app.emptyAnswer(), ...answer };
    return [app.answerReady(question, s), app.answerReady(question, s) && app.answerRight(question, s)];
  };
  for (const type of ['choice', 'complete', 'truth']) {
    assert.deepEqual(check({ ...choice, type }, {}), [false, false]);
    assert.deepEqual(check({ ...choice, type }, { selected: 0 }), [true, false]);
    assert.deepEqual(check({ ...choice, type }, { selected: 1 }), [true, true]);
  }
  assert.deepEqual(check(order, { wordOrder: [0, 1] }), [false, false]);
  assert.deepEqual(check(order, { wordOrder: [1, 0, 2] }), [true, false]);
  assert.deepEqual(check(order, { wordOrder: [0, 1, 2] }), [true, true]);
  assert.deepEqual(check(match, { pairs: { 0: 0, 1: 1 } }), [false, false]);
  assert.deepEqual(check(match, { pairs: { 0: 1, 1: 0, 2: 2 } }), [true, false]);
  assert.deepEqual(check(match, { pairs: { 0: 0, 1: 1, 2: 2 } }), [true, true]);
});

test('todas as perguntas publicadas podem ser desenhadas', () => {
  const app = loadApp();
  for (const question of app.LESSONS.flatMap((l) => l.questions)) {
    const html = app.QUESTION_VIEWS[question.type](question, { ...app.emptyAnswer(), bank: app.questionBank(question), checked: false });
    assert.ok(html.includes('<button'));
    assert.doesNotMatch(html, /undefined|null|___/);
  }
});
