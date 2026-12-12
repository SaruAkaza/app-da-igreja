import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const contentPath = path.resolve('dist/content.js');
const contentSource = fs.readFileSync(contentPath, 'utf8');

function loadContent() {
  const sandbox = {};
  vm.runInNewContext(`${contentSource}\nthis.__exported = { UNITS, LESSONS };`, sandbox);
  return sandbox.__exported;
}

test('units and lessons have valid structure and unique ids', () => {
  const { UNITS, LESSONS } = loadContent();
  assert.ok(Array.isArray(UNITS) && UNITS.length >= 3);
  assert.ok(Array.isArray(LESSONS) && LESSONS.length >= 9);

  for (const unit of UNITS) {
    assert.ok(unit.title && unit.subtitle && unit.icon && unit.short);
  }

  const ids = new Set();
  for (const lesson of LESSONS) {
    assert.ok(lesson.id && !ids.has(lesson.id), `Duplicate or missing lesson id: ${lesson.id}`);
    ids.add(lesson.id);
    assert.ok(Number.isInteger(lesson.unit) && lesson.unit >= 0 && lesson.unit < UNITS.length);
    assert.ok(lesson.title && lesson.icon && lesson.ref && lesson.theme);
    assert.ok(lesson.reading && lesson.reflection);
    assert.ok([].concat(lesson.reading).every((text) => typeof text === 'string' && text));
    // O servidor e o banco aceitam avaliações de 4 ou 5 perguntas por lição.
    assert.ok(Array.isArray(lesson.questions) && lesson.questions.length >= 4 && lesson.questions.length <= 5);

    for (const q of lesson.questions) {
      assert.ok(q.prompt && q.explain);
      if (['choice', 'complete', 'truth'].includes(q.type)) {
        assert.ok(Array.isArray(q.options) && (q.type === 'truth' ? q.options.length === 2 : q.options.length >= 3));
        assert.equal(new Set(q.options).size, q.options.length);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
        if (q.type === 'complete') assert.equal(q.text.split('___').length, 2);
      } else if (q.type === 'match') {
        assert.ok(q.pairs.length >= 3 && q.pairs.every((pair) => pair.length === 2 && pair.every(Boolean)));
        for (const side of [0, 1]) assert.equal(new Set(q.pairs.map((pair) => pair[side])).size, q.pairs.length);
      } else if (q.type === 'order') {
        assert.ok(Array.isArray(q.words) && q.words.length >= 2);
      } else {
        assert.fail(`Unknown question type: ${q.type}`);
      }
    }
  }
});
