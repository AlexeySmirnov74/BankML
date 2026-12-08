import { expect, test } from '@playwright/test';

const treasury = 'treasury-market-briefing';
const projectPath = `/projects/${treasury}/`;
const publicPaths = ['/', '/scenarios/', '/banks/', '/hardware/', '/glossary/', '/start/', '/method/', '/changes/'];
const projectTabs = ['overview', 'data', 'workflow', 'resources', 'economics', 'quality', 'requirements'];

async function open(page, path) {
  expect((await page.goto(path)).ok(), path).toBe(true);
  await page.locator('body[data-ready=true]').waitFor();
}

async function expectNoOverflow(page, surface) {
  const { width, body, workspace } = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    body: document.documentElement.scrollWidth,
    workspace: document.querySelector('#workspace').scrollWidth - document.querySelector('#workspace').clientWidth
  }));
  expect(body, surface).toBeLessThanOrEqual(width + 1);
  expect(workspace, surface).toBeLessThanOrEqual(1);
}

async function setPalette(page, palette) {
  await page.locator('#palette-toggle').click();
  await page.locator(`[data-palette-choice=${palette}]`).click();
  await expect(page.locator('html')).toHaveAttribute('data-palette', palette);
}

async function fitsViewport(locator) {
  return locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  });
}

async function textContrast(locator, pseudo = null) {
  return locator.evaluate((element, selector) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const pixel = canvas.getContext('2d');
    const layers = [];
    for (let node = element; node; node = node.parentElement) layers.unshift(getComputedStyle(node).backgroundColor);
    pixel.fillStyle = '#fff';
    pixel.fillRect(0, 0, 1, 1);
    for (const layer of layers) {
      pixel.fillStyle = layer;
      pixel.fillRect(0, 0, 1, 1);
    }
    const luminance = () => {
      const [r, g, b] = Array.from(pixel.getImageData(0, 0, 1, 1).data).slice(0, 3).map(channel => {
        const weight = channel / 255;
        return weight <= 0.04045 ? weight / 12.92 : ((weight + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const background = luminance();
    pixel.fillStyle = getComputedStyle(element, selector).color;
    pixel.fillRect(0, 0, 1, 1);
    const foreground = luminance();
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  }, pseudo);
}

async function downloadText(download) {
  let text = '';
  for await (const chunk of await download.createReadStream()) text += chunk.toString();
  return text;
}

async function openRequirements(page) {
  await page.locator('.export-menu > summary').click();
  const control = page.locator('.export-options [data-brief]');
  await control.click();
  return control;
}

for (const width of [390, 1440]) {
  test.describe(`Окна справочника при ширине ${width} px`, () => {
    test.use({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });

    test('Восемь общих страниц позволяют прочитать заголовок и перейти из футера', async ({ page }) => {
      for (const path of publicPaths) {
        await open(page, path);
        await expect(page.locator('#workspace h1'), path).toBeVisible();
        await expect(page.locator('.site-footer a[data-page=hardware]'), path).toBeVisible();
        await expectNoOverflow(page, path);
      }
      await page.locator('.site-footer a[data-page=banks]').click();
      await expect(page).toHaveURL(/\/banks\/$/);
    });

    test('Все вкладки проекта, сравнение, требования, экспорт и печать помещаются в окно', async ({ page }) => {
      await open(page, projectPath);
      for (const tab of projectTabs) {
        const button = page.locator(`.content-tabs [data-tab=${tab}]`);
        await button.click();
        await expect(button).toHaveAttribute('aria-current', 'page');
        await expectNoOverflow(page, tab);
        if (tab === 'economics') {
          const columns = await page.locator('.staffing-stage-grid').evaluate(grid =>
            getComputedStyle(grid).gridTemplateColumns.split(' ').length
          );
          expect(columns).toBe(width === 390 ? 1 : 2);
        }
      }

      const requirements = await openRequirements(page);
      const dialog = page.getByRole('dialog', { name: 'Основа требований к проекту' });
      await expect(dialog.getByRole('textbox').first()).toBeVisible();
      await expect(dialog.locator('#download-brief')).toBeVisible();
      expect(await fitsViewport(dialog)).toBe(true);
      await expectNoOverflow(page, 'форма требований');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(requirements).toBeFocused();
      await page.locator('.export-menu > summary').click();

      await page.locator('.content-tabs [data-tab=economics]').click();
      const term = page.locator('.estimate-strip [data-term=fte]').first();
      await term.click();
      const popover = page.locator('#term-popover');
      await expect(popover).toContainText('полной занятости');
      expect(await fitsViewport(popover)).toBe(true);
      await page.keyboard.press('Escape');
      await expect(term).toBeFocused();

      await page.locator('.export-menu > summary').click();
      await expect(page.locator('.export-options')).toBeVisible();
      await expectNoOverflow(page, 'меню экспорта');
      await page.locator('.export-options [data-print=full]').click();
      await expect(page.locator('.print-document')).toBeVisible();
      await expect(page.locator('.print-document .launch-steps > li .launch-step[open]')).toHaveCount(6);
      await expectNoOverflow(page, 'полная печатная версия');
      await page.locator('[data-return-project]').click();
      await expect(page.locator('.project-actions [data-compare]')).toBeVisible();

      await page.locator('.project-actions [data-compare]').click();
      await open(page, '/projects/employee-knowledge/');
      await page.locator('.project-actions [data-compare]').click();
      await page.locator('.site-footer [data-view=compare]').click();
      await expect(page.locator('#workspace h1')).toBeInViewport();
      await expect(page.locator('.compare-card h2')).toHaveText(['Обзор событий для казначейства', 'База знаний для сотрудников']);
      await expectNoOverflow(page, 'сравнение');
    });
  });
}

test('Окна палитры, подсказки и требований помещаются на узких и низких экранах', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await open(page, '/');
  await page.locator('#palette-toggle').click();
  const panel = page.locator('#palette-panel');
  await expect(panel).toBeVisible();
  expect(await fitsViewport(panel)).toBe(true);
  const lastPalette = panel.locator('[data-palette-choice=graphite]');
  await lastPalette.focus();
  await expect(lastPalette).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(panel).toBeHidden();

  await page.setViewportSize({ width: 320, height: 844 });
  await open(page, projectPath);
  await openRequirements(page);
  const dialog = page.locator('#brief-dialog');
  await expect(dialog).toBeVisible();
  expect(await fitsViewport(dialog)).toBe(true);
  expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 390, height: 844 });
  const term = page.locator('.guide-section [data-term=gpu]').first();
  await term.click();
  const definition = page.locator('#term-popover');
  await expect(definition).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(() => fitsViewport(definition)).toBe(true);
  await page.keyboard.press('Escape');
  await page.locator('.guide-export [data-print=brief]').click();
  await expect(page.locator('.print-document h1')).toBeInViewport();
});

test('Подписи этапов и подсказка поиска читаются в тёмных палитрах', async ({ page }) => {
  await open(page, projectPath);
  await page.locator('#theme-toggle').click();
  for (const palette of ['blue', 'emerald', 'indigo', 'graphite']) {
    await setPalette(page, palette);
    expect(await textContrast(page.locator('.process-step-actor').first()), `${palette}: исполнитель этапа`).toBeGreaterThanOrEqual(4.5);
    expect(await textContrast(page.locator('.process-step-data dt').first()), `${palette}: подпись входа`).toBeGreaterThanOrEqual(4.5);
  }
  await open(page, '/scenarios/');
  for (const palette of ['blue', 'emerald', 'indigo', 'graphite']) {
    await setPalette(page, palette);
    expect(await textContrast(page.locator('#directory-search'), '::placeholder'), `${palette}: подсказка поиска`).toBeGreaterThanOrEqual(4.5);
  }
});

test('Бюджет пилота пересчитывается, а палитра и тема сохраняются на вкладке плана', async ({ page }) => {
  await open(page, `${projectPath}?tab=economics`);
  const pilot = page.locator('[data-staffing-phase=pilot]');
  await expect(pilot.locator('[data-staffing-group=dedicated] [data-staffing-role]')).toHaveCount(1);
  const gross = pilot.locator('[data-staffing-gross]').first();
  const initialGross = await gross.innerText();
  const transition = page.locator('[data-staffing-phase=transition]');
  await transition.locator('summary').click();
  await expect(transition).toContainText('Разовый бюджет работодателя');
  await expect(transition.locator('[data-staffing-role]').first()).toBeVisible();
  await page.locator('.calculation-settings > summary').click();
  await page.locator('.cost-settings > summary').click();
  await page.locator('#param-salaryFactor').fill('1.5');
  await page.locator('#param-salaryFactor').press('Tab');
  await expect(gross).not.toHaveText(initialGross);
  await page.locator('.content-tabs [data-tab=requirements]').click();

  const firstStep = page.locator('.launch-steps > li .launch-step').first();
  const colors = new Set();
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.locator('#theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const palette of ['blue', 'emerald', 'indigo', 'graphite']) {
      await setPalette(page, palette);
      await expect(firstStep.locator('summary')).toBeVisible();
      await expectNoOverflow(page, `${theme}/${palette}`);
      colors.add(await page.locator('html').evaluate(html => getComputedStyle(html).getPropertyValue('--blue').trim()));
    }
  }
  expect(colors.size).toBe(8);
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'graphite');
});

test('План казначейства показывает конкретные вводные и переносит все этапы в Markdown', async ({ page }) => {
  await open(page, `${projectPath}?tab=requirements`);
  const steps = page.locator('.launch-steps > li .launch-step');
  await expect(steps).toHaveCount(6);
  await expect(steps.nth(0).locator('.launch-actions')).toBeVisible();
  await steps.nth(1).locator('summary').click();
  await expect(steps.nth(1).locator('.launch-inputs')).toContainText('Разрешённые рыночные публикации');
  await expect(steps.nth(1).locator('.launch-actions')).toContainText('published_at, received_at');
  await steps.nth(2).locator('summary').click();
  await expect(steps.nth(2).locator('.launch-result')).toContainText('изменением доходности в процентных пунктах');

  const headings = await steps.locator('.launch-step-heading > strong').allTextContents();
  expect(headings).toHaveLength(6);
  await openRequirements(page);
  await page.locator('#project-context').fill('Сверяем проверяемые события с источниками.');
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 5000 }),
    page.locator('#download-brief').click()
  ]);
  const markdown = await downloadText(download);
  expect(markdown).toContain('Сверяем проверяемые события с источниками.');
  expect(markdown).toContain('## Что подготовить до старта');
  expect(markdown).toContain('### Ручной маршрут и допуск');
  for (const title of headings) expect(markdown).toContain(title);
  expect(markdown).toContain('published_at, received_at');
  expect(markdown).toContain('ссылкой на раздел источника');
  expect(markdown).toContain('изменением доходности в процентных пунктах');
  expect(markdown).not.toContain('DOC-26-17');
  expect(markdown).toContain('Минимум для пилота');
  expect(markdown).toContain('Промышленная эксплуатация');
});
