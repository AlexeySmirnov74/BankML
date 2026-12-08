import { expect, test } from '@playwright/test';
import { discoveryPublished } from '../../assets/discovery-published.js';

async function whileLoadingSpecification(page, project, verify) {
  const isSpecification = url => url.pathname === `/data/projects/${project}.json`;
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route(isSpecification, async route => {
    await hold;
    await route.continue();
  });

  try {
    await Promise.all([
      page.waitForRequest(request => isSpecification(new URL(request.url()))),
      page.goto(`/projects/${project}/?tab=data`, { waitUntil: 'commit' }),
    ]);
    await verify();
  } finally {
    release();
  }
  await page.locator('body[data-ready=true]').waitFor();
}

for (const [project, metric] of Object.entries(discoveryPublished)) {
  test(`Результат из публикации остаётся при загрузке и смене вкладки ${project}`, async ({ page }) => {
    const summary = page.locator('.implementation-card .discovery-published');
    const verifySummary = async () => {
      await expect(summary).toBeVisible();
      await expect(summary.locator('p')).toHaveText([metric.text, metric.context]);
    };

    await whileLoadingSpecification(page, project, verifySummary);
    await expect(page.locator('.content-tabs [data-tab=data]')).toHaveAttribute('aria-current', 'page');
    await verifySummary();

    for (const tab of ['quality', 'overview', 'data']) {
      await page.locator(`.content-tabs [data-tab=${tab}]`).click();
      await verifySummary();
    }
  });
}

test('Обычная карточка сохраняет описание проекта до загрузки спецификации', async ({ page }) => {
  await whileLoadingSpecification(page, 'employee-knowledge', async () => {
    await expect(page.locator('.project-heading h1')).toHaveText('База знаний для сотрудников');
    await expect(page.locator('.demo-intro')).toContainText('Поиск инструкции сотрудником');
  });
  await expect(page.locator('.content-tabs [data-tab=data]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.demo-stage').first()).toBeVisible();
});

test('Карточка АТБ показывает поля входа и первоисточник внедрения', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects/ru-atb-loan-face-match/?tab=data');
  await page.locator('body[data-ready=true]').waitFor();

  const source = page.locator('.implementation-card .source-button');
  await expect(source).toHaveAttribute('href', /^https:\/\/smartengines\.ru\/news\//);
  const input = page.locator('.demo-artifact[data-artifact=source-data]').first();
  await expect(input).toContainText('Селфи клиента и портрет из его паспорта');
  await expect(input.locator('.artifact-records tbody tr')).toHaveCount(5);
  await input.locator('.schema-details summary').click();
  const selfie = input.locator('tr[data-field=selfie_ref]');
  await expect(selfie).toContainText('Ссылка на селфи');
  await expect(selfie).toContainText('selfie_ref');
  await expect(input.locator('tr[data-field=passport_photo_ref]')).toBeVisible();
  await expect(input.locator('.schema-details pre')).toContainText('"selfie_ref"');
  await expect(input.locator('.schema-details pre')).not.toContainText('"селфи"');
  await expect(input).not.toContainText(/SELF-26|ATB-APP/);
  await expect(page.locator('.published-evidence')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('Агрегаты по извлечению платёжных сущностей привязаны к публикации', async ({ page }) => {
  await page.goto('/projects/ru-gazprombank-aml-payment-ner/?tab=data');
  await page.locator('body[data-ready=true]').waitFor();
  const evidence = page.locator('.published-evidence');
  await expect(evidence.getByRole('heading', { name: 'Показатели из публикации' })).toBeVisible();
  await expect(evidence.locator('tbody tr')).toHaveCount(4);
  const extraction = evidence.getByRole('row', { name: /Корректный разбор моделью/ });
  await expect(extraction).toContainText('90');
  await expect(extraction).toContainText('% сущностей');
  await expect(evidence.getByRole('link')).toHaveAttribute('href', 'https://www.gazprombank.tech/blog/1217/');
});

test('Проектные идеи доступны на отдельной странице с постоянным адресом', async ({ page }) => {
  await page.goto('/scenarios/');
  await page.locator('body[data-ready=true]').waitFor();
  await page.locator('main a[data-page=ideas]').first().click();
  await expect(page).toHaveURL('/ideas/');
  await expect(page.getByRole('heading', { name: 'Проектные идеи', exact: true })).toBeVisible();
  await expect(page.locator('.ideas-view .scenario-row')).toHaveCount(30);
  await expect(page.locator('.ideas-view .publication-link')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.ideas-view .scenario-row')).toHaveCount(30);
});

for (const project of ['ru-raiffeisen-long-term-agent-context-memory', 'ru-sovcombank-personal-sales-scripts']) {
  test(`Публикация и расчёт выровнены в шапке проекта ${project}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/projects/${project}/`);
    await page.locator('body[data-ready=true]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const toolbar = page.locator('.project-toolbar');
    const publication = page.locator('.implementation-card');
    const budget = page.locator('.project-budget-preview');
    const sourceLink = await publication.locator('.source-button').getAttribute('href');
    const sourceBox = await publication.boundingBox();
    const budgetBox = await budget.boundingBox();
    const actions = await toolbar.boundingBox();
    expect(Math.abs(sourceBox.y - budgetBox.y)).toBeLessThan(2);
    expect(sourceBox.y - (actions.y + actions.height)).toBeLessThanOrEqual(24);
    expect(sourceBox.x + sourceBox.width).toBeLessThan(budgetBox.x);

    await page.locator('.content-tabs [data-tab=data]').click();
    await expect(publication.locator('.source-button')).toHaveAttribute('href', sourceLink);
    await expect(budget).toBeVisible();

    await page.setViewportSize({ width: 360, height: 820 });
    const mobileSource = await publication.boundingBox();
    const mobileBudget = await budget.boundingBox();
    expect(mobileSource.y).toBeGreaterThanOrEqual(mobileBudget.y + mobileBudget.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}
