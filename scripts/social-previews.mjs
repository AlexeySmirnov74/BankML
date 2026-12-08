import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const width = 1200;
const height = 630;
const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const publicDescriptions = {
  home: 'Кейсы банков, структура данных, ресурсы и стоимость запуска.',
  scenarios: 'Выберите проект по задаче, типу данных или банку.',
  ideas: 'Идеи для банковских процессов, структура данных и план пилота.',
  banks: 'Найдите проекты банка и откройте публикации, на которых основаны кейсы.',
  glossary: 'Понятные объяснения терминов из карточек, расчётов и схем.',
  hardware: 'Проверьте, какие проекты можно запустить на имеющемся оборудовании.',
  models: 'Сравните размеры моделей, требования к памяти и опубликованные замеры скорости.',
  start: 'От выбора задачи и разбора исходных данных до подготовки плана пилота.',
  method: 'Как рассчитаны сроки, ресурсы, команда и стоимость проекта.',
  changes: 'Обновления каталога, схем данных и инструментов.'
};

function previewItems(ideas, pageTitles) {
  const cases = ideas.filter(idea => idea.implementation);
  const banks = new Set(cases.map(idea => idea.implementation.bank).filter(Boolean));
  const metrics = {
    home: [[ideas.length, 'сценариев'], [cases.length, 'кейсов'], [banks.size, 'банков']],
    scenarios: [[ideas.length, 'сценариев'], [cases.length, 'кейсов'], [ideas.length - cases.length, 'идей']],
    banks: [[banks.size, 'банков'], [cases.length, 'кейсов']]
  };
  const pages = Object.entries({ home: '', scenarios: 'Сценарии ИИ для банков', ...pageTitles }).map(([route, title]) => {
    if (!safeSlug.test(route)) throw Error('Invalid public preview route: ' + route);
    return {
      slug: route === 'home' ? 'bankml' : 'page-' + route,
      title: route === 'home' ? 'ИИ в банковских процессах' : title,
      kicker: route === 'home' ? 'Практический справочник для банков' : 'Справочник BankML',
      summary: publicDescriptions[route] || publicDescriptions.home,
      footer: route === 'ideas' ? 'Структура данных и плановые оценки' : 'Открытые публикации и планы запуска',
      metrics: metrics[route],
      type: route === 'home' ? 'home' : 'page'
    };
  });
  const projects = ideas.map(idea => ({
    slug: idea.id,
    title: idea.title,
    kicker: idea.implementation ? 'Банковский кейс' : 'Проектная идея',
    summary: idea.summary,
    footer: [idea.category, 'Структура данных и план запуска'].filter(Boolean).join(' · '),
    type: 'project'
  }));
  const items = [...pages, ...projects];
  const names = new Set();
  for (const { slug } of items) {
    if (typeof slug !== 'string' || !safeSlug.test(slug) || names.has(slug)) throw Error('Invalid or duplicate preview filename: ' + slug);
    names.add(slug);
  }
  return items;
}

async function optionalFile(path) {
  try {
    return await readFile(path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return false;
  }
}

async function renderPreviews(tasks, fonts) {
  const { chromium } = await import('playwright');
  const executablePath = process.env.CHROME_PATH ||
    (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.setContent(previewMarkup(fonts));
    await page.evaluate(async () => {
      await document.fonts.load('800 32px Manrope', 'BankML Справочник');
      await document.fonts.ready;
    });
    for (const { item, stablePath } of tasks) {
      await page.evaluate(populatePreview, item);
      await page.screenshot({ path: stablePath, type: 'png' });
    }
  } finally {
    await browser.close();
  }
}

function previewMarkup({ cyrillic, latin }) {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<style>
@font-face {
  font-family: Manrope;
  src: url(data:font/woff2;base64,${cyrillic.toString('base64')}) format('woff2');
  font-weight: 400 800;
  unicode-range: U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116;
}
@font-face {
  font-family: Manrope;
  src: url(data:font/woff2;base64,${latin.toString('base64')}) format('woff2');
  font-weight: 400 800;
  unicode-range: U+0000-024F,U+2000-206F,U+2070-209F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body {
  margin: 0;
  width: ${width}px;
  height: ${height}px;
  border-top: 8px solid #285fe8;
  color: #12243b;
  background: #f6f8fc;
  font-family: Manrope, 'Segoe UI', sans-serif;
}
.frame {
  height: 100%;
  padding: 38px 58px 36px;
  display: grid;
  grid-template-rows: 52px minmax(0, 1fr) 40px;
  gap: 20px;
}
header, footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 13px;
  font-size: 31px;
  letter-spacing: -.05em;
  font-weight: 800;
}
.mark {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #fff;
  background: #10213b;
  font-size: 23px;
  letter-spacing: 0;
}
.wordmark span { color: #285fe8; }
.domain { color: #52647e; font-size: 22px; font-weight: 650; }
.layout {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 1fr) 222px;
  gap: 46px;
}
.layout.single { grid-template-columns: minmax(0, 1fr); }
.kicker {
  margin: 0 0 15px;
  color: #285fe8;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: .06em;
  text-transform: uppercase;
}
h1 {
  margin: 0;
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -.046em;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}
.summary {
  margin: 17px 0 0;
  max-width: 860px;
  color: #52647e;
  font-size: 25px;
  font-weight: 550;
  line-height: 1.35;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.panel {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: 222px;
  border: 1px solid #d5e0f3;
  border-radius: 23px;
  background: #edf2ff;
}
.panel img { display: block; width: 176px; height: 176px; }
.panel.metrics {
  justify-items: stretch;
  min-height: auto;
  padding: 23px;
}
.metric {
  display: grid;
  gap: 3px;
  padding: 12px 0;
  border-bottom: 1px solid #d0dcf3;
  color: #52647e;
  font-size: 23px;
  font-weight: 650;
}
.metric:first-child { padding-top: 0; }
.metric:last-child { padding-bottom: 0; border: 0; }
.metric strong {
  color: #285fe8;
  font-size: 42px;
  letter-spacing: -.05em;
  line-height: 1.04;
  font-weight: 800;
}
[data-type="home"] .metric:first-child strong { font-size: 55px; }
footer {
  padding-top: 15px;
  border-top: 1px solid #d5deeb;
  color: #52647e;
  font-size: 20px;
  font-weight: 650;
}
</style>
</head>
<body>
<div class="frame">
  <header>
    <div class="brand"><span class="mark">B</span><span class="wordmark">Bank<span>ML</span></span></div>
    <span class="domain">bankml.ru</span>
  </header>
  <main class="layout">
    <div class="copy">
      <p class="kicker"></p>
      <h1></h1>
      <p class="summary"></p>
    </div>
    <aside class="panel" hidden>
      <img alt="" hidden>
      <div class="figures" hidden></div>
    </aside>
  </main>
  <footer></footer>
</div>
</body>
</html>`;
}

async function populatePreview(item) {
  const layout = document.querySelector('.layout');
  const title = document.querySelector('h1');
  const panel = document.querySelector('.panel');
  const icon = panel.querySelector('img');
  const figures = panel.querySelector('.figures');
  const hasMetrics = Boolean(item.metrics?.length);
  document.body.dataset.type = item.type;
  document.querySelector('.kicker').textContent = item.kicker;
  document.querySelector('.summary').textContent = item.summary || '';
  document.querySelector('footer').textContent = item.footer;
  title.textContent = item.title;

  layout.classList.toggle('single', !hasMetrics && !item.art);
  panel.classList.toggle('metrics', hasMetrics);
  panel.hidden = !hasMetrics && !item.art;
  icon.hidden = !item.art;
  figures.hidden = !hasMetrics;
  if (item.art) {
    icon.src = item.art;
    await icon.decode();
  }
  figures.replaceChildren(...(item.metrics || []).map(([value, name]) => {
    const metric = document.createElement('div');
    metric.className = 'metric';
    const number = document.createElement('strong');
    const label = document.createElement('span');
    number.textContent = value;
    label.textContent = name;
    metric.append(number, label);
    return metric;
  }));
  let size = item.type === 'home' ? 77 : 63;
  title.style.fontSize = size + 'px';
  while (title.getBoundingClientRect().height > 220 && size > 35) {
    size -= 1;
    title.style.fontSize = size + 'px';
  }
  if (title.getBoundingClientRect().height > 220 ||
      document.querySelector('.copy').getBoundingClientRect().height > layout.getBoundingClientRect().height) {
    throw Error('Social preview text does not fit: ' + item.slug);
  }
}

export async function ensureSocialPreviews(ideas, output = 'dist', { version, pageTitles } = {}) {
  if (version !== undefined && (typeof version !== 'string' || !safeSlug.test(version))) throw Error('Invalid social preview version');
  const directory = join(output, 'assets', 'social');
  const manifestPath = join(output, 'data', 'social-manifest.json');
  const manifestBytes = await optionalFile(manifestPath);
  const previous = manifestBytes ? JSON.parse(manifestBytes.toString('utf8')) : {};
  const [cyrillic, latin, source] = await Promise.all([
    readFile('assets/fonts/manrope-cyrillic.woff2'),
    readFile('assets/fonts/manrope-latin.woff2'),
    readFile(new URL(import.meta.url))
  ]);
  const renderVersion = createHash('sha256').update(source).update(cyrillic).update(latin).digest('hex');
  const manifest = {};
  const files = [];
  for (const item of previewItems(ideas, pageTitles)) {
    const art = item.type === 'project'
      ? await optionalFile(join(output, 'assets', 'projects-thumbnails', item.slug + '.svg'))
      : undefined;
    const hash = createHash('sha256').update(renderVersion).update(JSON.stringify(item));
    if (art) hash.update(art);
    const digest = hash.digest('hex');
    manifest[item.slug] = digest;
    const filename = item.slug + '.png';
    const stablePath = join(directory, filename);
    const shouldRender = previous[item.slug] !== digest || !await exists(stablePath);
    files.push({ item: { ...item, art: art && 'data:image/svg+xml;base64,' + art.toString('base64') }, filename, stablePath, shouldRender });
  }
  await mkdir(directory, { recursive: true });
  const pending = files.filter(file => file.shouldRender);
  if (pending.length) await renderPreviews(pending, { cyrillic, latin });
  if (version) {
    const versioned = join(directory, version);
    await mkdir(versioned, { recursive: true });
    for (const { filename, stablePath, shouldRender } of files) {
      const target = join(versioned, filename);
      if (shouldRender || !await exists(target)) await copyFile(stablePath, target);
    }
  }
  await mkdir(join(output, 'data'), { recursive: true });
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  if (pending.length) console.log(`Подготовлено PNG-превью: ${pending.length}`);
}
