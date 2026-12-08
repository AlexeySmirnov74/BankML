import {expect,test} from '@playwright/test';

const mistral='mistral-small-3-2-24b-instruct-2506';
const project='/projects/employee-knowledge/';
const speeds = ['1897.06','53.15'];

async function openModels(page,path='/models/'){
 await page.goto(path);
 await page.locator('.llm-result-count').waitFor();
}

test('Справочник использует оборудование и переносит только опубликованный замер',async({page})=>{
 await openModels(page);
 await expect(page.locator('.llm-inventory')).toContainText('Пример конфигурации');
 await expect(page.locator('.llm-inventory')).toContainText('1 × RTX 3090');
 await page.locator('#llm-search').fill('Mistral Small 3.2');
 const row=page.locator(`[data-llm-model="${mistral}"]`);
 await expect(row).toHaveAttribute('data-llm-status','fits');
 await expect(row).toContainText('Опубликованный замер');
 await expect(row.getByRole('link',{name:'Источник замера'})).toHaveAttribute('href',/localllmadvisor\.com/);
 const floor=page.locator('[data-llm-filter=minSpeed]');
 await floor.fill('80');await floor.press('Tab');
 await expect(row).toHaveCount(0);
 await floor.fill('50');await floor.press('Tab');
 await expect(row).toBeVisible();
 await page.locator(`[data-llm-benchmark="${mistral}"]`).click();
 await expect(page).toHaveURL(new RegExp(`/hardware/\\?model=${mistral}`));
 await expect(page.locator('[data-model-benchmark-note]')).toBeVisible();
 await expect(page.locator('[data-hardware=prefill]')).toHaveValue(speeds[0]);
 await expect(page.locator('[data-hardware=decode]')).toHaveValue(speeds[1]);
 await expect(page.locator('[data-hardware=model]')).toHaveValue('catalog');
 await page.getByRole('button',{name:'Рассчитать',exact:true}).click();
 await expect(page.locator('#hardware-results')).toBeVisible();
 await page.reload();
 await expect(page.locator('[data-model-benchmark-note]')).toBeVisible();
 await page.locator('[data-hardware=gpu]').selectOption('rtx4090');
 await expect(page.locator('[data-model-benchmark-note]')).toBeHidden();
 await expect(page.locator('[data-hardware=prefill]')).toHaveValue('0');
 await expect(page.locator('[data-hardware=decode]')).toHaveValue('0');
 await page.locator('.hardware-models-entry a[data-page=models]').click();
 await expect(page.locator('.llm-inventory')).toContainText('RTX 4090');
 await expect(row).toContainText('61,6');
});

test('Дробный замер участвует в подборе для исходной карточки и сохраняет модель',async({page})=>{
 const id='employee-knowledge';
 await page.addInitScript(projectId=>localStorage.setItem('bankml-v1',JSON.stringify({
  settings:{[projectId]:{monthly:240000}},
  hardware:{mode:'pilot',perHost:2,hosts:4,cpu:128,ram:512}
 })),id);
 await page.goto(`/projects/${id}/?tab=resources`);
 await page.locator('body[data-ready=true]').waitFor();
 await page.locator('.resource-entry [data-page=models]').click();
 await expect(page.locator('.llm-project-context')).toContainText(/240\s*000/);
 await page.locator('#llm-search').fill('Mistral Small 3.2');
 await page.locator(`[data-llm-benchmark="${mistral}"]`).click();
 await expect(page).toHaveURL(new RegExp(`/hardware/\\?model=${mistral}&project=${id}`));
 await expect(page.locator('[data-hardware=model] option:checked')).toHaveText('Mistral Small 3.2 24B · Q4_K_M · GGUF');
 await page.getByRole('button',{name:'Рассчитать',exact:true}).click();
 const row=page.locator(`#hardware-results [data-hardware-project="${id}"]`);
 await expect(row.locator('.hardware-project-meta')).toContainText(/240\s*000/);
 await row.locator('summary').click();
 await expect(row).toContainText('Оценка по опубликованному замеру');
 await expect(row).toContainText('13,3 GiB на веса');
 await expect(page.locator('.hardware-models-entry a')).toHaveAttribute('href',new RegExp(`/models/\\?model=${mistral}&project=${id}`));
});

test('Из проекта можно открыть модели и вернуться к ресурсам проекта на телефоне',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto(project+'?tab=resources');
 await page.locator('.resource-entry [data-page=models]').click();
 await expect(page).toHaveURL(/\/models\/\?project=employee-knowledge/);
 const projectLink=page.locator('.llm-project-context [data-project=employee-knowledge]');
 await expect(projectLink).toHaveText('База знаний для сотрудников');
 await expect(page.locator('.llm-result-count')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await projectLink.click();
 await expect(page).toHaveURL(/employee-knowledge\/\?tab=resources/);
 await expect(page.locator('.resource-entry')).toBeVisible();
});

test('CPU и серверные замеры сохраняют смысл при отсутствии точного совпадения',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('bankml-v1',JSON.stringify({
  hardware:{gpu:'h200',hosts:2,perHost:0,ram:64},
  llmOptions:{layout:'tp',devices:2}
 })));
 await openModels(page);
 await expect(page.locator('.llm-inventory')).toContainText('Сервер без видеокарт');
 await expect(page.locator('[data-llm-model]').first()).toContainText('ОЗУ сервера');
 await expect(page.locator('[data-llm-benchmark]')).toHaveCount(0);
 await page.locator('.llm-inventory [data-page=hardware]').click();
 await page.locator('[data-hardware=perHost]').fill('1');
 await page.locator('[data-hardware=perHost]').press('Tab');
 await page.locator('.hardware-models-entry [data-page=models]').click();
 await page.locator('[data-llm-benchmark-list] summary').click();
 await expect(page.locator('[data-llm-benchmark-list]')).toContainText('H200');
 await expect(page.locator('[data-llm-benchmark]')).toHaveCount(0);
});

test('После ошибки загрузки справочник повторяет запрос без перезагрузки приложения',async({page})=>{
 const request=/\/data\/llm-catalog\.json\?v=/;
 await page.route(request,route=>route.abort());
 await page.goto('/models/');
 await expect(page.getByRole('heading',{name:'Справочник недоступен'})).toBeVisible();
 await page.unroute(request);
 await page.locator('[data-llm-retry]').click();
 await expect(page.locator('.llm-result-count')).toBeVisible();
});

test('Пункт моделей не перекрывает поиск на узком настольном экране',async({page})=>{
 await page.setViewportSize({width:1081,height:900});
 await openModels(page);
 const nav=page.locator('.topnav [data-page=models]');
 await expect(nav).toHaveAttribute('aria-current','page');
 const last=await page.locator('.topnav .compare-nav').boundingBox();
 const search=await page.locator('.topbar .search-wrap').boundingBox();
 expect(last.x+last.width).toBeLessThanOrEqual(search.x);
});
