import { expect, test } from '@playwright/test';

const projectPath = '/projects/ru-gazprombank-aml-payment-ner/';
const layouts = [
  { name: 'компьютер', viewport: { width: 1440, height: 900 } },
  { name: 'телефон', viewport: { width: 390, height: 844 } },
];

async function openProject(page, viewport, tab = '') {
  await page.setViewportSize(viewport);
  await page.goto(`${projectPath}${tab ? `?tab=${tab}` : ''}`);
  await page.locator('body[data-ready=true]').waitFor();
}

async function scrollPosition(page) {
  return page.evaluate(() => {
    const workspace = document.querySelector('#workspace');
    const tabs = workspace.querySelector('.content-tabs');
    return {
      tabsTop: tabs.getBoundingClientRect().top,
      tabsLeft: tabs.scrollLeft,
      workspaceTop: workspace.scrollTop,
      workspaceLeft: workspace.scrollLeft,
      windowTop: window.scrollY,
      windowLeft: window.scrollX,
    };
  });
}

async function expectStartInView(target) {
  const { top, headerBottom, scrollportTop, viewportHeight } = await target.evaluate(element => {
    const workspace = document.querySelector('#workspace');
    return {
      top: element.getBoundingClientRect().top,
      headerBottom: document.querySelector('.topbar').getBoundingClientRect().bottom,
      scrollportTop: getComputedStyle(workspace).overflowY === 'visible' ? 0 : workspace.getBoundingClientRect().top,
      viewportHeight: innerHeight,
    };
  });
  const visibleTop = Math.max(0, headerBottom, scrollportTop);
  expect(top).toBeGreaterThanOrEqual(visibleTop - 1);
  expect(top).toBeLessThan(Math.min(visibleTop + 150, viewportHeight / 2));
  await expect(target).toBeInViewport();
}

for (const { name, viewport } of layouts) {
  test(`Обычная вкладка сохраняет положение, прокрутку и фокус (${name})`, async ({ page }) => {
    await openProject(page, viewport, 'data');
    const tabs = page.locator('.content-tabs');
    const budget = tabs.locator('[data-tab=economics]');
    const heading = await page.locator('.project-heading').elementHandle();
    const rail = await tabs.elementHandle();
    await tabs.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await budget.evaluate(element => {
      element.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
      element.focus({ preventScroll: true });
    });
    const before = await scrollPosition(page);
    expect(before.workspaceTop + before.windowTop).toBeGreaterThan(0);
    if (viewport.width < 780) expect(before.tabsLeft).toBeGreaterThan(0);

    await page.keyboard.press('Enter');

    await expect(budget).toHaveAttribute('aria-current', 'page');
    await expect(budget).toBeFocused();
    await expect(page).toHaveURL(`${projectPath}?tab=economics`);
    await expect(page.locator('.economic-results')).toBeVisible();
    await expect(page.locator('.implementation-card .discovery-published')).toContainText('90% сущностей');
    expect(await page.evaluate(([originalHeading, originalRail]) => (
      originalHeading === document.querySelector('.project-heading')
      && originalRail === document.querySelector('.content-tabs')
    ), [heading, rail])).toBe(true);
    const after = await scrollPosition(page);
    for (const key of Object.keys(before)) expect(Math.abs(after[key] - before[key]), key).toBeLessThanOrEqual(1);
  });

  test(`Кнопки внутри обзора ведут к метрикам и раскрытому контролю (${name})`, async ({ page }) => {
    await openProject(page, viewport);
    const panel = page.locator('.tab-content');
    const measure = panel.getByRole('button', { name: 'Как измерить', exact: true });
    await measure.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await measure.click();

    await expect(page).toHaveURL(`${projectPath}?tab=quality`);
    await expect(panel).toBeFocused();
    await expect(panel.getByRole('heading', { name: 'Метрики пилота', exact: true })).toBeVisible();
    await expectStartInView(panel);

    await page.locator('.content-tabs [data-tab=overview]').click();
    await panel.locator('[data-tab=controls]').click();

    const controls = panel.locator('.quality-controls');
    const summary = controls.locator(':scope > summary');
    await expect(controls).toHaveAttribute('open', '');
    await expect(summary).toBeFocused();
    await expectStartInView(summary);
  });
}
