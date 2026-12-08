import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { directoryPageBounds, directoryPageCount, directoryPath } from '../assets/catalog-pagination.js';
import { hasPublishedMeasurement, searchCatalog } from '../assets/search.js';
import { discoveryPublished } from '../assets/discovery-published.js';

const read = file => readFile(new URL('../' + file, import.meta.url));
const ideas = JSON.parse(await read('data/ideas.json'));

test('Статус кейса и опубликованный замер отбираются по разным признакам', () => {
  for (const status of ['production', 'pilot']) {
    const expected = ideas.filter(idea => idea.implementation?.status === status);
    assert.ok(expected.length > 0);
    assert.deepEqual(searchCatalog(ideas, '', { status }).map(({ idea }) => idea), expected);
    assert.deepEqual(searchCatalog(ideas, '', { status, measure: 'published' }).map(({ idea }) => idea),
      expected.filter(idea => discoveryPublished[idea.id]?.measurement));
  }
  const measured = searchCatalog(ideas, '', { measure: 'published' });
  assert.ok(measured.length > 0 && measured.length < ideas.filter(idea => idea.implementation).length);
  assert.ok(measured.every(({ idea }) => hasPublishedMeasurement(idea)));
});

test('Каждый сценарий открывается со своей страницы каталога без JavaScript', async () => {
  const sitemap = (await read('dist/sitemap.xml')).toString('utf8');
  const found = [];
  const pages = directoryPageCount(ideas.length);
  for (let page = 1; page <= pages; page++) {
    const path = directoryPath({}, page);
    const html = (await read(`dist${path}index.html`)).toString('utf8');
    const { start, end } = directoryPageBounds(ideas.length, page);
    const actual = [...html.matchAll(/<h2><a href="\/projects\/([^/]+)\/" data-project=/g)].map(([, id]) => id);
    assert.deepEqual(actual, ideas.slice(start, end).map(({ id }) => id), path);
    found.push(...actual);
    assert.ok(html.includes(`<link rel="canonical" href="https://bankml.ru${path}">`), path);
    assert.ok(sitemap.includes(`<loc>https://bankml.ru${path}</loc>`), path);
    if (page < pages) assert.ok(html.includes(`href="${directoryPath({}, page + 1)}" data-page="scenarios" data-directory-page rel="next"`), path);
  }
  assert.deepEqual(found, ideas.map(({ id }) => id));
});

test('Упакованный поиск сохраняет исходный индекс и снижает передачу данных', async () => {
  const [packed, json] = await Promise.all([read('dist/data/search-index.gz.bin'), read('dist/data/search-index.json')]);
  assert.deepEqual(gunzipSync(packed), json);
  assert.ok(packed.length < json.length / 2);
});
