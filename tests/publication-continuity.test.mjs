import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { projectComparison } from '../assets/discovery-comparison.js';
import { discoveryPublished } from '../assets/discovery-published.js';
import { projectDiscovery } from '../assets/discovery.js';
import { estimate } from '../assets/model.js';
import { catalogView, esc, tabs } from '../assets/views.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function publicationBlock(html, where) {
  const cards = [...html.matchAll(/<section class="implementation-card"[^>]*>[\s\S]*?<\/section>/g)];
  assert.ok(cards.length <= 1, `Лишняя публикация в ${where}`);
  return cards[0]?.[0] ?? '';
}

function comparisonBlock(html) {
  return html.match(/<section\b[^>]*\bclass="[^"]*\bdiscovery-comparison(?=["\s])[^"]*"[^>]*>[\s\S]*?<\/section>/)?.[0];
}

test('Во всех проектах публикация и её результат сохраняются на каждой вкладке', () => {
  const catalog = JSON.parse(read('data/ideas.json'));
  const salary = JSON.parse(read('data/salaries.json'));
  for (const { id, implementation } of catalog) {
    const { project, ...contract } = JSON.parse(read(`dist/data/projects/${id}.json`));
    const ssr = read(`dist/projects/${id}/index.html`);
    const overview = publicationBlock(ssr, `${id} SSR`);
    const comparison = comparisonBlock(ssr);
    const publishedResult = discoveryPublished[id];
    const result = estimate(project, salary);
    const { pairs, targets, checks } = projectComparison(project, projectDiscovery(project, contract), result);

    assert.ok(comparison, `${id} SSR: нет сравнения результатов`);
    const metrics = [...comparison.matchAll(/<tr\b[^>]*\bdata-metric-origin="([^"]+)"/g)];
    assert.equal(metrics.length, pairs.length, `${id} SSR: строки с сопоставимыми значениями`);
    assert.equal(comparison.includes('<table'), pairs.length > 0, `${id} SSR: таблица сравнения`);
    assert.equal([...comparison.matchAll(/\bdata-pilot-target(?=[=\s>])/g)].length, targets.length, `${id} SSR: цели пилота`);
    assert.equal([...comparison.matchAll(/\bdata-pilot-check(?=[=\s>])/g)].length, checks.length, `${id} SSR: проверки пилота`);
    assert.ok(!metrics.some(([, origin]) => origin === 'measurement'), `${id} SSR: замер без значений попал в таблицу`);
    assert.ok(!comparison.includes('Замерить до пилота'), `${id} SSR: повторяющаяся заглушка замера`);
    assert.equal(comparison.includes('class="discovery-comparison-evidence"'), Boolean(publishedResult), `${id} SSR: опубликованное значение`);
    if (project.workload.kind === 'audio') {
      assert.ok(!metrics.some(([, origin]) => origin === 'calculation'), `${id}: минуты аудио попали в расчёт трудозатрат`);
    }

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

    for (const [tab] of tabs) {
      const where = `${id} / ${tab}`;
      const html = catalogView(project, result, { compare: [], salary, tab }, contract);
      assert.equal(publicationBlock(html, where), overview, `${where}: меняется публикация после загрузки`);
      if (tab === 'overview') assert.equal(comparisonBlock(html), comparison, `${where}: меняются метрики после загрузки`);
    }
  }
});
