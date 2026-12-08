import { expect, test } from '@playwright/test';

const cases = [
  ['ru-vtb-mobile-identity-ocr', 'stage-fields', 'birth_date'],
  ['ru-alfa-operator-ai-coaching', 'stage-draft', 'assessment_reference'],
  ['client-knowledge-assistant', 'stage-chunks', 'document_id'],
  ['ru-gazprombank-aml-payment-ner', 'stage-result', 'recipient_city'],
  ['ru-alfa-ivr-voice-routing', 'stage-draft', 'intent'],
  ['transaction-fraud-scoring', 'stage-features', 'feature_as_of'],
  ['financial-reporting-narrative', 'stage-analysis', 'accounting_basis']
];

async function open(page, id, tab = 'workflow') {
  await page.goto(`/projects/${id}/${tab ? `?tab=${tab}` : ''}`);
  await page.locator('body[data-ready=true]').waitFor();
  return page.locator('.workflow-view');
}

function node(svg, id) {
  return svg.locator(`[data-workflow-node][href="#workflow-node-${id}"]`);
}

async function expectConnectionsInViewBox(svg) {
  const clipped = await svg.evaluate(el => {
    const box = el.viewBox.baseVal;
    return [...el.querySelectorAll('[data-workflow-edge]')].flatMap(edge => {
      const { x, y, width, height } = edge.getBBox();
      const inside = x >= box.x && y >= box.y && x + width <= box.x + box.width && y + height <= box.y + box.height;
      return inside ? [] : [`${edge.dataset.from} → ${edge.dataset.to}`];
    });
  });
  expect(clipped).toEqual([]);
}

for (const [id, stage, field] of cases) {
  test(`Открывается предметная схема по прямой ссылке · ${id}`, async ({ page }) => {
    const view = await open(page, id);
    const svg = view.locator('svg.workflow-svg');
    await expect(page.locator('.content-tabs [data-tab=workflow]')).toHaveAttribute('aria-current', 'page');
    await expect(svg).toBeVisible();
    await expect(svg.locator(':scope > title')).not.toBeEmpty();
    await expect(svg.locator(':scope > desc')).not.toBeEmpty();
    await expectConnectionsInViewBox(svg);
    for (const kind of ['source', 'storage', 'review', 'queue', 'metrics', 'compute']) {
      await expect(svg.locator(`[data-node-kind=${kind}]`).first()).toBeVisible();
    }
    const stageNode = node(svg, stage);
    const detail = view.locator(`#workflow-node-${stage}`);
    await expect(stageNode).toBeVisible();
    await expect(detail).not.toHaveAttribute('open', '');
    await stageNode.focus();
    await page.keyboard.press('Enter');
    await expect(detail).toHaveAttribute('open', '');
    await expect(detail.locator('summary')).toBeFocused();
    await expect(detail).toContainText(field);
  });
}

test('На узком экране подписи помещаются в узлы, крупная схема прокручивается внутри вкладки', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 790 });
  const view = await open(page, 'client-knowledge-assistant');
  const viewport = view.locator('.workflow-viewport');
  const svg = viewport.locator('svg.workflow-svg');
  await page.evaluate(() => document.fonts.ready);
  const actual = view.locator('[name=workflow-size][value=actual]');
  await actual.focus();
  await page.keyboard.press('Space');
  await expect(actual).toBeChecked();
  const viewportBounds = await viewport.evaluate(el => ({ width: el.clientWidth, scroll: el.scrollWidth }));
  expect(viewportBounds.scroll).toBeGreaterThan(viewportBounds.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  expect(await svg.evaluate(el => {
    const viewBox = el.viewBox.baseVal;
    const overflow = [];
    for (const node of el.querySelectorAll('a[data-workflow-node]')) {
      const rect = node.querySelector('rect')?.getBoundingClientRect();
      if (!rect) { overflow.push(node.getAttribute('href')); continue; }
      for (const text of node.querySelectorAll('text')) {
        const labelText = text.textContent.trim();
        if (!labelText) continue;
        const label = text.getBoundingClientRect();
        if (label.left < rect.left - 1 || label.right > rect.right + 1
          || label.top < rect.top - 1 || label.bottom > rect.bottom + 1) overflow.push(labelText);
      }
    }
    return { validViewBox: viewBox.width > 0 && viewBox.height > 0, overflow };
  })).toEqual({ validViewBox: true, overflow: [] });
  await viewport.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  expect(await viewport.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  const fit = view.locator('[name=workflow-size][value=fit]');
  await fit.focus();
  await page.keyboard.press('Space');
  await expect(fit).toBeChecked();
  await expect.poll(() => viewport.evaluate(el => el.scrollWidth)).toBeLessThan(viewportBounds.scroll);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test('При смене вкладки остаются заголовок и публикация, SVG скачивается как самостоятельный файл', async ({ page }) => {
  const id = 'ru-vtb-mobile-identity-ocr';
  const view = await open(page, id, 'data');
  const heading = await page.locator('.project-heading').elementHandle();
  const tabs = page.locator('.content-tabs');
  const tab = tabs.locator('[data-tab=workflow]');
  const publication = page.locator('.implementation-card');
  const source = await publication.innerText();
  await tab.evaluate(element => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
    element.focus({ preventScroll: true });
  });
  const top = await tabs.evaluate(el => el.getBoundingClientRect().top);
  await page.keyboard.press('Enter');
  await expect(tab).toBeFocused();
  await expect(page).toHaveURL(`/projects/${id}/?tab=workflow`);
  await expect(publication).toHaveText(source);
  expect(await heading.evaluate(el => el === document.querySelector('.project-heading'))).toBe(true);
  expect(Math.abs(await tabs.evaluate(el => el.getBoundingClientRect().top) - top)).toBeLessThanOrEqual(1);

  const svg = view.locator('svg.workflow-svg');
  const edgeCount = await svg.locator('[data-workflow-edge]').count();
  const nodeCount = await svg.locator('[data-workflow-node]').count();
  expect(edgeCount).toBeGreaterThan(0);
  const [file] = await Promise.all([
    page.waitForEvent('download'), view.locator('[data-workflow-download]').click()
  ]);
  expect(file.suggestedFilename()).toBe(`bankml-${id}-workflow.svg`);
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  const xml = Buffer.concat(chunks).toString('utf8');
  expect(await page.evaluate(({ xml, edgeCount, nodeCount }) => {
    const document = new DOMParser().parseFromString(xml, 'image/svg+xml');
    return document.documentElement.localName === 'svg'
      && !document.querySelector('parsererror, script, foreignObject')
      && Boolean(document.querySelector('title')?.textContent.trim())
      && document.querySelectorAll('g[data-node-kind]').length === nodeCount
      && document.querySelectorAll('[data-workflow-edge]').length === edgeCount;
  }, { xml, edgeCount, nodeCount })).toBe(true);
});

test('Схема использует сохранённый поток и контур проекта', async ({ page }) => {
  const view = await open(page, 'ru-vtb-mobile-identity-ocr', 'economics');
  const budget = page.locator('#pilot-budget-form');
  await budget.locator('[name=monthly]').fill('375000');
  await budget.locator('[name=environment]').selectOption('cpu');
  await budget.getByRole('button', { name: 'Рассчитать' }).click();
  await page.locator('.content-tabs [data-tab=workflow]').click();
  const compute = node(view.locator('svg.workflow-svg'), 'compute');
  await compute.focus();
  await page.keyboard.press('Enter');
  const details = view.locator('#workflow-node-compute');
  await expect(details).toContainText(/375\s000 документов\/мес\./u);
  await expect(details).toContainText('Контур на CPU');
  await expect(details).toContainText('0 GPU');
});
