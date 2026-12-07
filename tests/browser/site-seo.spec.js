import { expect, test } from '@playwright/test';

const origin = 'https://bankml.ru';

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
