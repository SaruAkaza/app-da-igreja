import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const contentSource = fs.readFileSync(path.resolve('dist/content.js'), 'utf8');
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
    crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000000' },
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
    `${contentSource}\n${appSource}\nthis.__app = { dateKey, dayBefore, streak, bestStreak, unlocked, nextLesson, getAchievements, state, LESSONS, UNITS };`,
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
