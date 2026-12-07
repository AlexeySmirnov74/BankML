import{test,expect}from'@playwright/test';import fs from'node:fs';
import{ideas}from'./catalog-fixture.js';
const demos=JSON.parse(fs.readFileSync(new URL('../../data/demos.json',import.meta.url)));
const demosById=new Map(demos.map(d=>[d.id,d]));
const groupSize=10;
for(let offset=0;offset<ideas.length;offset+=groupSize){
 const projects=ideas.slice(offset,offset+groupSize);
 test(`Все разделы проектов ${offset+1}–${offset+projects.length}`,async({page})=>{
 test.setTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/projects/employee-knowledge/');await page.locator('body[data-ready=true]').waitFor();await expect(page.locator('.demo-intro')).toBeVisible();
 for(const i of projects){
  const d=demosById.get(i.id);await page.evaluate(id=>{location.hash=id},i.id);await expect(page.locator('h1')).toHaveText(i.title);
  await page.locator('[data-tab=overview]').click();await expect(page.locator('.demo-intro')).toContainText(d.context);const img=page.locator('.process-picture img:visible');await expect(img).toBeVisible();await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth>0)).toBe(true);
  await expect(page.locator('[data-play],[data-step],[data-process-speed]')).toHaveCount(0);
  await page.locator('.content-tabs [data-tab=data]').click();await expect(page.locator('.demo-stage')).toHaveCount(d.stages.length);await expect(page.locator('.demo-stage').last()).toContainText(d.artifacts.find(a=>a.id===d.result).title);
  await page.locator('[data-tab=economics]').click();await expect(page.locator('.economic-results')).toContainText('ROI за 3 года');await expect(page.locator('[data-econ=environment]')).toBeVisible();await page.locator('[data-tab=quality]').click();await expect(page.locator('.quality-metric')).toHaveCount(d.metrics.length);await expect(page.locator('.tab-content')).toContainText(d.metrics[0].name);
  await page.locator('.quality-controls>summary').click();await expect(page.locator('.control-list>article')).toHaveCount(d.technical.controls.length);await expect(page.locator('.tab-content')).toContainText('Контракты обмена');await expect(page.locator('.tab-content')).toContainText('не доказывают абсолютную');
  await page.locator('[data-tab=resources]').click();await expect(page.locator('.tab-content')).toContainText('CPU');await expect(page.locator('.hardware-presets>article')).toHaveCount(3);await page.locator('[data-tab=economics]').click();await expect(page.locator('.tab-content h2').first()).toHaveText('Команда и ФОТ');await expect(page.locator('.salary-table')).toBeVisible();
  await page.locator('[data-tab=requirements]').click();await expect(page.locator('.six-week-plan>article')).toHaveCount(6);await expect(page.locator('.tab-content')).toContainText(i.acceptance[0]);expect(await page.locator('#workspace').innerText()).not.toMatch(/undefined|NaN/);
 }
 expect(errors).toEqual([]);
 });
}

test('Обе версии всех SVG загружаются и текст не выходит за блоки',async({page})=>{
 test.setTimeout(60000);await page.goto('/');await page.locator('body[data-ready=true]').waitFor();
 const errors=await page.evaluate(async ds=>{
  const errors=[];
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-2000px;top:0;width:1000px;';document.body.append(host);
  for(const d of ds)for(const path of [d.diagram.desktop,d.diagram.mobile]){
   const r=await fetch('./'+path);if(!r.ok){errors.push(path+': HTTP '+r.status);continue}host.innerHTML=await r.text();const svg=host.querySelector('svg');if(!svg||host.querySelector('parsererror')){errors.push(path+': XML');continue}
   for(const g of svg.querySelectorAll('g>g')){const rect=g.querySelector('rect');if(!rect)continue;const x=+rect.getAttribute('x'),y=+rect.getAttribute('y'),w=+rect.getAttribute('width'),h=+rect.getAttribute('height');for(const t of g.querySelectorAll('text')){const b=t.getBBox();if(b.x<x-1||b.y<y-1||b.x+b.width>x+w+1||b.y+b.height>y+h+1)errors.push(path+': '+t.textContent)}}
  }host.remove();return errors;
 },demos);expect({count:errors.length,examples:errors.slice(0,8)}).toEqual({count:0,examples:[]});
});
