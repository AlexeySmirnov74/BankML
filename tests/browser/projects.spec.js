import{test,expect}from'@playwright/test';import fs from'node:fs';
import{ideas}from'./catalog-fixture.js';
import{discoveryExamples}from'../../assets/discovery-examples.js';
const demos=JSON.parse(fs.readFileSync(new URL('../../data/demos.json',import.meta.url)));
const demosById=new Map(demos.map(d=>[d.id,d]));
const groupSize=10;
for(let offset=0;offset<ideas.length;offset+=groupSize){
 const projects=ideas.slice(offset,offset+groupSize);
 test(`Все разделы проектов ${offset+1}–${offset+projects.length}`,async({page})=>{
 test.setTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/projects/employee-knowledge/');await page.locator('body[data-ready=true]').waitFor();await expect(page.locator('.demo-intro')).toBeVisible();
 for(const i of projects){
  const d=demosById.get(i.id);await page.evaluate(id=>{location.hash=id},i.id);await expect(page.locator('h1')).toHaveText(i.title);
  await page.locator('[data-tab=overview]').click();
  await expect(page.locator('.demo-intro')).toContainText(discoveryExamples[i.id]?.heading||d.context);
  await expect(page.locator('.process-sequence .process-step h3')).toHaveText(d.stages.map(stage=>stage.title));
  await expect(page.locator('.process-step-description')).toHaveText(d.stages.map(stage=>stage.description));
  await expect(page.locator('.process-step-data > div:last-child dd')).toHaveText(d.stages.map(stage=>d.artifacts.find(artifact=>artifact.id===stage.output).title));
  await expect(page.locator('#pilot-preparation .pilot-preparation-card')).toHaveCount(4);
  await expect(page.locator('#pilot-preparation select, img[src*="/processes/"]')).toHaveCount(0);
  await expect(page.locator('[data-play],[data-step],[data-process-speed]')).toHaveCount(0);
  await page.locator('.content-tabs [data-tab=data]').click();
  const stages=page.locator('.demo-stage');
  await expect(stages).toHaveCount(d.stages.length);
  const stageContent=await stages.evaluateAll(elements=>elements.map(element=>({
   title:element.querySelector('.stage-heading h2').textContent,
   owner:element.querySelector('.stage-heading p').textContent,
   inputs:element.querySelector('.stage-input').textContent,
   output:element.querySelector('.stage-output').textContent,
   check:element.querySelector('.stage-check p').textContent,
   exception:element.querySelector('.stage-exception p').textContent
  })));
  const artifacts=new Map(d.artifacts.map(artifact=>[artifact.id,artifact]));
  for(const [index,stage] of d.stages.entries()){
   const actual=stageContent[index];
   expect(actual.title,i.id).toBe(stage.title);
   expect(actual.owner,i.id).toBe(stage.actor);
   for(const input of stage.inputs)expect(actual.inputs,i.id).toContain(artifacts.get(input).title);
   expect(actual.output,i.id).toContain(artifacts.get(stage.output).title);
   expect(actual.check,i.id).toBe(stage.check);
   expect(actual.exception,i.id).toBe(stage.exception);
  }
  await page.locator('[data-tab=economics]').click();await expect(page.locator('.economic-results')).toContainText('ROI за 36 месяцев');await expect(page.locator('[data-econ=environment]')).toBeVisible();await page.locator('[data-tab=quality]').click();await expect(page.locator('.quality-metric')).toHaveCount(d.metrics.length);await expect(page.locator('.tab-content')).toContainText(d.metrics[0].name);
  await page.locator('.quality-controls>summary').click();await expect(page.locator('.control-list>article')).toHaveCount(d.technical.controls.length);await expect(page.locator('.tab-content')).toContainText('Контракты обмена');await expect(page.locator('.tab-content')).toContainText('не доказывают абсолютную');
  await page.locator('[data-tab=resources]').click();await expect(page.locator('.tab-content')).toContainText('CPU');await expect(page.locator('.hardware-presets>article')).toHaveCount(3);
  await page.locator('[data-tab=economics]').click();
  const staffing=page.locator('.budget-team[data-staffing]');
  await expect(staffing).toBeVisible();
  for(const [phase,label] of [['pilot','Минимальный пилот'],['operations','Промышленная эксплуатация']]){
   const team=staffing.locator(`[data-staffing-phase=${phase}]`);
   await expect(team.getByRole('heading',{name:label,exact:true})).toBeVisible();
   await expect(team.locator('[data-staffing-role]').first()).toBeVisible();
   await expect(team.locator('[data-staffing-gross]').first()).toContainText(/\d/);
  }
  await expect(staffing.locator('[data-staffing-phase=pilot] [data-staffing-group=dedicated] [data-staffing-role]').first()).toBeVisible();
  await expect(staffing.locator('[data-staffing-phase=transition]')).toBeVisible();
  await page.locator('[data-tab=requirements]').click();
  const launch=page.locator('.launch-steps > li .launch-step');
  await expect(launch).toHaveCount(6);
  const launchContent=await launch.evaluateAll(elements=>elements.map(element=>({
   open:element.open,
   sections:['summary','.launch-step-lead','.launch-actions','.launch-inputs','.launch-result','.launch-gate'].map(selector=>
    element.querySelector(selector)?.textContent.trim()||'')
  })));
  expect(launchContent.map(stage=>stage.open),i.id).toEqual([true,false,false,false,false,false]);
  for(const [index,stage] of launchContent.entries()){
   expect(stage.sections.every(section=>section.length>3),`${i.id}: этап запуска ${index+1}`).toBe(true);
  }
  await expect(page.locator('.tab-content')).toContainText(i.acceptance[0]);expect(await page.locator('#workspace').innerText()).not.toMatch(/undefined|NaN/);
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
