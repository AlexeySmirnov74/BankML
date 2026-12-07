import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pageTitles } from '../assets/pages.js';
import { notFoundMetadata, projectPageMetadata, projectPageUrl, publicPageMetadata, publicPageUrl, socialMetadata } from '../assets/page-metadata.js';
import { renderPageHead, sitemapXml } from '../scripts/site-seo.mjs';

const version = '2a0d028972daac39';
const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const template = await read('templates/index.html');
const robotsText = await read('hosting/robots.txt');
const ideas = JSON.parse(await read('data/ideas.json'));
const pages = Object.keys(pageTitles);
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
  const urls = [...sitemapXml(pages, ideas).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(urls, [...pages.map(publicPageUrl), ...ideas.map(idea => projectPageUrl(idea.id))]);
  assert.ok(urls.every(url => !/[?#]|404\.html/.test(url)));
  assert.match(robotsText, /^User-agent: \*\r?\nAllow: \/\r?$/m);
  assert.match(robotsText, /^Clean-param: tab \/projects\/$/m);
  assert.match(robotsText, /^Sitemap: https:\/\/bankml\.ru\/sitemap\.xml$/m);
  assert.doesNotMatch(robotsText, /^Disallow:/m);
  const html = renderPageHead(template, notFoundMetadata);
  assert.match(html, /name="robots" content="noindex, follow"/);
  assert.doesNotMatch(html, /rel="canonical"|application\/ld\+json|property="og:/);
});
