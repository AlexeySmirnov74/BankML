import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { bankView, catalogStats, pageTitles } from '../assets/pages.js';
import { bankFromSlug, bankPagePath, bankSlug, casesByBank, validateBankDirectory } from '../assets/bank-directory.js';
import { bankPageMetadata, bankPageUrl, notFoundMetadata, projectPageMetadata, projectPageUrl, publicPageMetadata, publicPageUrl, socialMetadata } from '../assets/page-metadata.js';
import { renderPageHead, sitemapXml } from '../scripts/site-seo.mjs';
import { directoryPageCount, directoryPath } from '../assets/catalog-pagination.js';

const version = '2a0d028972daac39';
const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const template = await read('templates/index.html');
const robotsText = await read('hosting/robots.txt');
const ideas = JSON.parse(await read('data/ideas.json'));
const pages = Object.keys(pageTitles);
const { banks } = catalogStats(ideas);
const jsonLd = html => JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);

test('Сборка разрешает точный фрагмент Метрики одной политикой в заголовке Apache', async () => {
  const html = await read('dist/index.html');
  const script = html.match(/<!-- Yandex\.Metrika counter -->\s*<script type="text\/javascript">([\s\S]*?)<\/script>/)[1];
  const hash = createHash('sha256').update(script).digest('base64');
  const config = await read('dist/.htaccess');
  assert.equal((config.match(/Header always set Content-Security-Policy/g) || []).length, 1);
  assert.ok(config.includes(`'sha256-${hash}'`));
  assert.doesNotMatch(html, /http-equiv="Content-Security-Policy"|<base\b/);
});

test('У всех индексируемых страниц своё описание, заголовок и канонический URL', () => {
  const all = [...pages.map(page => publicPageMetadata(page, version)), ...ideas.map(idea => projectPageMetadata(idea, version))];
  for (const key of ['description', 'title', 'url', 'image']) {
    assert.ok(all.every(metadata => metadata[key]?.trim()), key);
    assert.equal(new Set(all.map(metadata => metadata[key])).size, all.length, key);
  }
  for (const metadata of all) {
    const url = new URL(metadata.url);
    assert.equal(url.origin, 'https://bankml.ru');
    assert.ok(url.pathname.endsWith('/'));
    assert.equal(url.search + url.hash, '');
    const { graph, twitter } = socialMetadata(metadata);
    assert.equal(graph['og:url'], metadata.url);
    assert.equal(graph['og:image'], twitter['twitter:image']);
    assert.ok(graph['og:image'].startsWith(`https://bankml.ru/assets/social/${version}/`));
    assert.ok(twitter['twitter:title'].length <= 70 && twitter['twitter:description'].length <= 200);
  }
  assert.match(all[0].image, /\/bankml\.png$/);
  assert.match(publicPageMetadata('models', version).image, /\/page-models\.png$/);
});

test('SSR добавляет один канонический адрес и описывает именно нужную страницу', () => {
  const home = publicPageMetadata('home', version);
  const homeHtml = renderPageHead(template, home, { page: 'home', ideas });
  assert.equal((homeHtml.match(/<link rel="canonical"/g) || []).length, 1);
  assert.equal((homeHtml.match(/<meta name="description"/g) || []).length, 1);
  assert.match(homeHtml, /og:site_name" content="BankML"/);
  assert.equal(jsonLd(homeHtml)['@graph'].find(node => node['@type'] === 'WebSite').url, publicPageUrl('home'));
  const directory = renderPageHead(template, publicPageMetadata('scenarios', version), { page: 'scenarios', ideas });
  const [{ mainEntity }] = jsonLd(directory)['@graph'];
  assert.equal(mainEntity['@type'], 'ItemList');
  assert.equal(mainEntity.numberOfItems, ideas.length);
  assert.equal(mainEntity.itemListElement[0].item, projectPageUrl(ideas[0].id));
  const idea = ideas.find(item => item.implementation);
  const metadata = projectPageMetadata(idea, version);
  const html = renderPageHead(template, metadata, { project: idea });
  const graph = jsonLd(html)['@graph'];
  const article = graph.find(node => node['@type'] === 'TechArticle');
  assert.equal(article.headline, idea.title);
  assert.equal(article.citation.url, idea.implementation.sourceUrl);
  assert.equal(article.image.url, metadata.image);
  assert.deepEqual(graph.find(node => node['@type'] === 'BreadcrumbList').itemListElement.map(item => item.item), [
    publicPageUrl('home'), publicPageUrl('scenarios'), metadata.url
  ]);
  assert.match(html, /twitter:card" content="summary_large_image"/);
});

test('Текст безопасно помещается в атрибуты HTML и JSON-LD', () => {
  const idea = { id: 'sample', title: 'Проверка $& </script><img src=x>', summary: 'Описание <входа> & "выхода".' };
  const html = renderPageHead(template, projectPageMetadata(idea, version), { project: idea });
  assert.doesNotMatch(html, /<img src=x>/);
  assert.match(html, /&lt;входа&gt; &amp; &quot;выхода&quot;/);
  assert.equal(jsonLd(html)['@graph'].find(node => node['@type'] === 'TechArticle').headline, idea.title);
});

test('Sitemap включает только канонические страницы, а 404 исключена из индекса', () => {
  const urls = [...sitemapXml(pages, ideas, banks).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  const directoryPages = Array.from({ length: directoryPageCount(ideas.length) - 1 }, (_, index) =>
    new URL(directoryPath({}, index + 2), publicPageUrl('home')).href);
  assert.deepEqual(urls, [...pages.map(publicPageUrl), ...directoryPages, ...banks.map(bankPageUrl), ...ideas.map(idea => projectPageUrl(idea.id))]);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(urls.every(url => !/[?#]|404\.html/.test(url)));
  assert.match(robotsText, /^User-agent: \*\r?\nAllow: \/\r?$/m);
  assert.match(robotsText, /^Clean-param: tab \/projects\/$/m);
  assert.match(robotsText, /^Sitemap: https:\/\/bankml\.ru\/sitemap\.xml$/m);
  assert.doesNotMatch(robotsText, /^Disallow:/m);
  const html = renderPageHead(template, notFoundMetadata);
  assert.match(html, /name="robots" content="noindex, follow"/);
  assert.doesNotMatch(html, /rel="canonical"|application\/ld\+json|property="og:/);
});

test('У каждого банка постоянный адрес, известные варианты имени сохраняют каноническую ссылку', () => {
  validateBankDirectory(banks);
  const slugs = banks.map(bankSlug);
  assert.equal(new Set(slugs).size, banks.length);
  assert.deepEqual(slugs.map(bankFromSlug), banks);
  assert.ok(slugs.every(slug => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)));
  assert.equal(bankPagePath('Банк Уралсиб'), '/banks/uralsib/');
  assert.equal(bankFromSlug('uralsib'), 'Уралсиб');
  assert.equal(bankPagePath('Банк из будущей подборки'), null);
  assert.equal(bankFromSlug('unknown-bank'), null);
  assert.throws(() => validateBankDirectory(['Банк из будущей подборки', 'Банк Уралсиб']), /canonical names/);
});

test('В банковском списке дата публикации и год доклада показываются раздельно', () => {
  const publications = [
    { sourceTitle: 'Исследование', checkedAt: '2026-03-01' },
    { sourceTitle: 'Доклад', conference: { name: 'Форум ML', year: 2025 }, status: 'pilot' },
    { sourceTitle: 'Статья', conference: { name: 'Конференция ML', year: 2024 }, publishedAt: '2025-01-03' }
  ].map((implementation, index) => ({
    id: 'case-' + index, title: implementation.sourceTitle, summary: 'Описание',
    guide: { task: 'Распознать документы' },
    implementation: { bank: 'ВТБ', sourceUrl: `https://example.test/${index}`, ...implementation }
  }));
  assert.deepEqual(casesByBank(publications, 'ВТБ').map(p => p.id), ['case-2', 'case-1', 'case-0']);
  const html = bankView(publications, 'ВТБ');
  assert.match(html, /Опубликовано <time datetime="2025-01-03">3 января 2025\s+г\.<\/time>/);
  assert.match(html, /Конференция ML · 2024/);
  assert.match(html, /Форум ML · 2025/);
  assert.match(html, /Проведённый пилот/);
  assert.match(html, /Дата источника не указана/);
  assert.doesNotMatch(html, /2026-03-01/);
  assert.match(html, /href="\/scenarios\/\?type=production&amp;bank=[^"]+&amp;task=/);
});

test('В SSR каждой банковской страницы есть канон, все кейсы и доступное общее превью', async () => {
  const sitemap = await read('dist/sitemap.xml');
  for (const bank of banks) {
    const bankPath = bankPagePath(bank);
    const html = await read(`dist${bankPath}index.html`);
    const metadata = bankPageMetadata(bank, version);
    assert.ok(html.includes(`<link rel="canonical" href="${metadata.url}">`), bank);
    assert.ok(sitemap.includes(`<loc>${metadata.url}</loc>`), bank);
    const cases = casesByBank(ideas, bank);
    assert.equal((html.match(/class="scenario-row"/g) || []).length, cases.length, bank);
    const graph = jsonLd(html)['@graph'];
    assert.deepEqual(graph[0].mainEntity.itemListElement.map(item => item.item), cases.map(idea => projectPageUrl(idea.id)));
    assert.match(html, /property="og:image" content="https:\/\/bankml\.ru\/assets\/social\/[a-f0-9]+\/page-banks\.png"/);
  }
});
