import { expect, test } from '@playwright/test';

const examples = [
  { id: 'ru-alfa-operator-ai-coaching', label: 'Страница 13 в PDF', locator: 'page', href: /^https:\/\/bijournal\.hse\.ru\/.+#page=13$/u },
  { id: 'ru-vtb-mobile-identity-ocr', label: 'Фрагмент статьи', locator: 'text', href: /^https:\/\/t1\.ru\/.+#:~:text=/u },
  { id: 'ru-rshb-svoe-new-customer-search-ranking', label: 'Таймкод 7:52', locator: 'time', href: /^https:\/\/rutube\.ru\/.+[?&]t=472$/u }
];

for (const { id, label, locator, href } of examples) {
  test(`Точное место в первоисточнике сохраняется при смене вкладки ${id}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 850 });
    await page.goto(`/projects/${id}/`);
    await page.locator('body[data-ready=true]').waitFor();
    const publication = page.locator('.implementation-card');
    const verify = async () => {
      await expect(publication.locator(`[data-source-locator="${locator}"]`).first()).toHaveText(label);
      await expect(publication.locator('.source-button')).toHaveAttribute('href', href);
    };
    await verify();
    await page.locator('.content-tabs [data-tab=data]').click();
    await verify();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}
