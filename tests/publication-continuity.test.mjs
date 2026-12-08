import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { discoveryPublished } from '../assets/discovery-published.js';
import { estimate } from '../assets/model.js';
import { catalogView, esc, tabs } from '../assets/views.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function publicationBlock(html, where) {
  const cards = [...html.matchAll(/<section class="implementation-card"[^>]*>[\s\S]*?<\/section>/g)];
  assert.ok(cards.length <= 1, `Лишняя публикация в ${where}`);
  return cards[0]?.[0] ?? '';
}

test('Во всех проектах публикация и её результат сохраняются на каждой вкладке', () => {
  const catalog = JSON.parse(read('data/ideas.json'));
  const salary = JSON.parse(read('data/salaries.json'));
  for (const { id, implementation } of catalog) {
    const { project, ...contract } = JSON.parse(read(`dist/data/projects/${id}.json`));
    const overview = publicationBlock(read(`dist/projects/${id}/index.html`), `${id} SSR`);
    const publishedResult = discoveryPublished[id];

    assert.equal(Boolean(overview), Boolean(implementation), `${id} SSR: публикация`);
    assert.equal(overview.includes('class="discovery-published"'), Boolean(publishedResult), `${id} SSR: результат`);
    if (implementation) {
      assert.ok(overview.includes(`href="${esc(implementation.sourceUrl)}"`), `${id} SSR: ссылка на первоисточник`);
      assert.ok(overview.includes(esc(implementation.sourceTitle)), `${id} SSR: название первоисточника`);
    }
    if (publishedResult) {
      assert.ok(overview.includes(esc(publishedResult.text)), `${id} SSR: текст результата`);
      assert.ok(overview.includes(`href="${esc(publishedResult.url)}"`), `${id} SSR: ссылка на результат`);
    }

    const result = estimate(project, salary);
    for (const [tab] of tabs) {
      const where = `${id} / ${tab}`;
      const html = catalogView(project, result, { compare: [], salary, tab }, contract);
      assert.equal(publicationBlock(html, where), overview, `${where}: меняется публикация после загрузки`);
    }
  }
});
