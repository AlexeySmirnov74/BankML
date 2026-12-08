import { test, expect } from '@playwright/test';

async function openHardware(page) {
  await page.goto('/hardware/');
  await page.locator('body[data-ready=true]').waitFor();
}

async function expectHardware(page, values) {
  for (const [field, value] of Object.entries(values)) {
    await expect(page.locator(`[data-hardware="${field}"]`)).toHaveValue(String(value));
  }
}

test('На первом открытии подставляются параметры сервера для прототипа', async ({ page }) => {
  await openHardware(page);
  await expectHardware(page, { gpu: 'rtx3090', perHost: 1, hosts: 1, cpu: 16, ram: 32, mode: 'prototype' });
  await expect(page.locator('#hardware-results')).toHaveCount(0);
  await page.getByRole('button', { name: 'Рассчитать', exact: true }).click();
  await expect(page.locator('.hardware-inventory')).toContainText('Прототип · 1 × RTX 3090 · Серверы: 1. vCPU на сервер: 16. RAM на сервер: 32 GB.');
});

test('Сохранённые настройки, включая ноль GPU и неизвестный CPU, переживают переходы и перезагрузку', async ({ page }) => {
  const saved = { gpu: 'a10080', perHost: 0, hosts: 2, cpu: null, ram: 256, mode: 'production' };
  await page.addInitScript(hardware => {
    if (!localStorage.getItem('specai-v1')) {
      localStorage.setItem('specai-v1', JSON.stringify({ hardware }));
    }
  }, saved);
  await openHardware(page);
  await expectHardware(page, { ...saved, cpu: '' });

  const cpu = page.locator('[data-hardware=cpu]');
  await cpu.fill('48');
  await cpu.press('Tab');
  await page.locator('.topnav [data-page=glossary]').click();
  await expect(page).toHaveURL(/\/glossary\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/hardware\/$/);
  await expectHardware(page, { ...saved, cpu: 48 });
  await page.reload();
  await page.locator('body[data-ready=true]').waitFor();
  await expectHardware(page, { ...saved, cpu: 48 });
});

test('Подбор из карточки сохраняет конкретный проект и введённый месячный поток', async ({ page }) => {
  const id = 'credit-document-extraction';
  await page.addInitScript(project => localStorage.setItem('bankml-v1', JSON.stringify({
    settings: { [project]: { monthly: 35500, pages: 6 } },
    hardware: { mode: 'pilot', cpu: 64, ram: 128, scale: .1 }
  })), id);
  await page.goto(`/projects/${id}/?tab=resources`);
  await page.locator('body[data-ready=true]').waitFor();
  await page.locator('.resource-entry [data-page=hardware]').click();
  await expect(page).toHaveURL(new RegExp(`/hardware/\\?project=${id}`));
  await expect(page.locator('[data-hardware-scope]')).toBeVisible();
  await page.getByRole('button', { name: 'Рассчитать', exact: true }).click();
  const result = page.locator('#hardware-results');
  await expect(result.locator('[data-hardware-project]')).toHaveCount(1);
  await expect(result.locator(`[data-hardware-project="${id}"] .hardware-project-meta`)).toContainText(/35\s*500/);
  await result.locator(`[data-hardware-project="${id}"] a[data-open-tab=resources]`).evaluate(link => {
    link.closest('details').open = true;
  });
  await result.locator(`[data-hardware-project="${id}"] a[data-open-tab=resources]`).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${id}/\\?tab=resources`));
});
