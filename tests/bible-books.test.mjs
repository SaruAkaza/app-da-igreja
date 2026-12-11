import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const source = fs.readFileSync(path.resolve('dist/bible-books.js'), 'utf8');

function loadBibleBooks() {
  const sandbox = {};
  vm.runInNewContext(`${source}\nthis.__exported = { TRANSLATIONS, BIBLE_BOOKS };`, sandbox);
  return sandbox.__exported;
}

test('bible catalog has 66 books and 1189 chapters with unique ids', () => {
  const { TRANSLATIONS, BIBLE_BOOKS } = loadBibleBooks();
  assert.ok(Array.isArray(TRANSLATIONS) && TRANSLATIONS.length >= 4);
  assert.equal(BIBLE_BOOKS.length, 66);

  const ids = new Set();
  let totalChapters = 0;
  for (const book of BIBLE_BOOKS) {
    assert.ok(book.id && !ids.has(book.id), `Duplicate id: ${book.id}`);
    ids.add(book.id);
    assert.ok(['AT', 'NT'].includes(book.testament));
    assert.ok(Number.isInteger(book.chapters) && book.chapters >= 1);
    totalChapters += book.chapters;
  }
  assert.equal(totalChapters, 1189);
});
