import { expect, test } from '@playwright/test';
import { casesForBank } from './catalog-fixture.js';

const origin = 'https://bankml.ru';

test('Клавиатура сохраняет фокус и адрес карточки при переходе к содержанию и смене вкладки', async ({ page }) => {
  const path = '/projects/collateral-document-review/?tab=data';
  const response = await page.goto(path);
  expect(response.headers()['content-security-policy']).toContain('script-src');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const skipLink = page.locator('.skip-link');
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(url => url.pathname + url.search === path);
  await expect(page.locator('#workspace')).toBeFocused();
  const resources = page.locator('.content-tabs [data-tab="resources"]');
  await resources.focus();
  await page.keyboard.press('Enter');
  await expect(resources).toBeFocused();
  await expect(page).toHaveURL(/\?tab=resources$/);
});

test('На странице 404 работают ссылки, а элементы приложения отсутствуют', async ({ page }) => {
  const response = await page.goto('/projects/unknown-html-audit-route/');
  expect(response.status()).toBe(404);
  expect(response.headers()['content-security-policy']).toContain('script-src');
  await expect(page.locator('h1')).toHaveText('Страница не найдена');
  await expect(page.locator('#search,#theme-toggle,#palette-toggle,[data-view="compare"]')).toHaveCount(0);
  await page.getByRole('link',{name:'Открыть все сценарии'}).click();
  await expect(page).toHaveURL(/\/scenarios\/$/);
});

test('Закрытый каталог пропускается клавиатурой, а поиск на узком экране доступен', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/projects/collateral-document-review/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await expect(page.locator('#implementation-filter')).toBeHidden();
  await page.keyboard.press('Control+k');
  await expect(page).toHaveURL(/\/scenarios\/$/);
  await expect(page.locator('#directory-search')).toBeFocused();
});

async function expectMetadata(page, path, imageName) {
  const { pathname, search } = new URL(path, origin);
  const canonical = origin + pathname;
  const version = await page.locator('meta[name="bankml-version"]').getAttribute('content');
  const image = `${origin}/assets/social/${version}/${imageName}.png`;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', image);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image);
  await expect(page).toHaveURL(url => url.pathname === pathname && url.search === search);
  const json = await page.locator('script[type="application/ld+json"]').textContent();
  const parsed = JSON.parse(json);
  expect(parsed['@graph'][0].url).toBe(canonical);
  return parsed['@graph'];
}

test('Метаданные меняются вместе с разделом, вкладки сохраняют канонический URL проекта', async ({ page }) => {
  await page.goto('/models/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expectMetadata(page, '/models/', 'page-models');
  await page.locator('.site-footer a[data-page="scenarios"]').click();
  const scenarios = await expectMetadata(page, '/scenarios/', 'page-scenarios');
  expect(scenarios[0].mainEntity['@type']).toBe('ItemList');

  const project = 'employee-knowledge';
  await page.locator(`.scenario-list a[data-project="${project}"]`).first().click();
  await page.locator('.content-tabs [data-tab="resources"]').click();
  const guide = await expectMetadata(page, `/projects/${project}/?tab=resources`, project);
  expect(guide.some(node => node['@type'] === 'TechArticle')).toBe(true);

  await page.goBack();
  const returned = await expectMetadata(page, '/scenarios/', 'page-scenarios');
  expect(returned.some(node => node['@type'] === 'TechArticle')).toBe(false);

  await page.locator('.brand').click();
  await expectMetadata(page, '/', 'bankml');
  const hero = page.locator('.hero-illustration');
  await expect(hero).toBeVisible();
  await expect.poll(() => hero.evaluate(image => image.complete && image.naturalWidth)).toBe(920);
  await expect(page.locator('.hero-example')).toHaveCount(0);
});

test('SSR выдаёт ту же каноническую страницу для прямой ссылки на вкладку', async ({ browser, request }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const project = 'collateral-document-review';
  await page.goto(`/projects/${project}/?tab=data`);
  await expectMetadata(page, `/projects/${project}/?tab=data`, project);
  const image = new URL(await page.locator('meta[property="og:image"]').getAttribute('content')).pathname;
  const response = await request.get(image);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/png');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
  for (const [path, type] of [['/favicon.svg', 'image/svg+xml'], ['/favicon.ico', 'image/'], ['/apple-touch-icon.png', 'image/png']]) {
    const icon = await request.get(path);
    expect(icon.ok()).toBe(true);
    expect(icon.headers()['content-type']).toContain(type);
  }
  await context.close();
});

test('Страница банка одинаково открывается по прямой ссылке и из карточки', async ({ browser, page, request }) => {
  const project = 'ru-vtb-mobile-identity-ocr';
  await page.goto(`/projects/${project}/`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('.project-bank-footer [data-bank-page=vtb]').click();
  await expect(page.locator('.bank-profile h1')).toHaveText('ВТБ');
  const graph = await expectMetadata(page, '/banks/vtb/', 'page-banks');
  expect(graph[0]['@type']).toBe('CollectionPage');
  expect(graph[0].mainEntity.numberOfItems).toBe(casesForBank('ВТБ'));
  await page.goBack();
  await expect(page.locator('.project-bank-footer [data-bank-page=vtb]')).toBeVisible();
  await page.goForward();
  await expect(page.locator('.bank-profile h1')).toHaveText('ВТБ');

  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const staticPage = await context.newPage();
    const response = await staticPage.goto('/banks/vtb/');
    expect(response.ok()).toBe(true);
    await expectMetadata(staticPage, '/banks/vtb/', 'page-banks');
    await expect(staticPage.locator('.bank-profile .scenario-row')).toHaveCount(casesForBank('ВТБ'));
    await expect(staticPage.locator('.bank-profile .publication-link').first()).toHaveAttribute('href', /^https:\/\//);
    const image = new URL(await staticPage.locator('meta[property="og:image"]').getAttribute('content')).pathname;
    expect((await request.get(image)).ok()).toBe(true);
  } finally {
    await context.close();
  }
});
