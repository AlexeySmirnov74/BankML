import{test,expect}from'@playwright/test';import fs from'node:fs';
import{ideas}from'./catalog-fixture.js';
import{discoveryExamples}from'../../assets/discovery-examples.js';
const contracts=JSON.parse(fs.readFileSync(new URL('../../data/project-contracts.json',import.meta.url)));
const groupSize=10;
for(let offset=0;offset<ideas.length;offset+=groupSize){
 const projects=ideas.slice(offset,offset+groupSize);
 test(`Все разделы проектов ${offset+1}–${offset+projects.length}`,async({page})=>{
 test.setTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/projects/employee-knowledge/');await page.locator('body[data-ready=true]').waitFor();await expect(page.locator('.demo-intro')).toBeVisible();
 for(const i of projects){
  const d=contracts[i.id];await page.evaluate(id=>{location.hash=id},i.id);await expect(page.locator('h1')).toHaveText(i.title);
  await page.locator('[data-tab=overview]').click();
  await expect(page.locator('.demo-intro h3')).toHaveText(discoveryExamples[i.id]?.heading||d.title);
  await expect(page.locator('.process-sequence .process-step h3')).toHaveText(d.stages.map(stage=>stage.title));
  await expect(page.locator('.process-step-description')).toHaveText(d.stages.map(stage=>stage.description));
  await expect(page.locator('.process-step-data > div:last-child dd')).toHaveText(d.stages.map(stage=>d.artifacts.find(artifact=>artifact.id===stage.output).title));
  await expect(page.locator('.example-pair .artifact-records tbody tr')).toHaveCount(10);
  await expect(page.locator('#pilot-preparation .pilot-preparation-card')).toHaveCount(4);
  await expect(page.locator('#pilot-preparation select, img[src*="/processes/"]')).toHaveCount(0);
  await expect(page.locator('[data-play],[data-step],[data-process-speed]')).toHaveCount(0);
  await page.locator('.content-tabs [data-tab=data]').click();
  const stages=page.locator('.demo-stage');
  await expect(stages).toHaveCount(d.stages.length);
  await expect(page.locator('.artifact-records').first()).toBeVisible();
  await expect(page.locator('.artifact-examples-label')).toHaveCount(1);
  await expect(page.locator('.sample-table,.sample-text')).toHaveCount(0);
  const stageContent=await stages.evaluateAll(elements=>elements.map(element=>({
   title:element.querySelector('.stage-heading h2').textContent,
   owner:element.querySelector('.stage-heading p').textContent,
   inputs:element.querySelector('.stage-input').textContent,
   output:element.querySelector('.stage-output').textContent,
   fields:[...element.querySelectorAll('.stage-output tr[data-field]')].map(row=>row.dataset.field),
   recordCount:element.querySelectorAll('.stage-output .artifact-records tbody tr').length,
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
   expect(actual.fields,i.id).toEqual(artifacts.get(stage.output).columns.map(column=>column.key));
   expect(actual.recordCount,i.id).toBe(5);
   expect(actual.check,i.id).toBe(stage.check);
   expect(actual.exception,i.id).toBe(stage.exception);
  }
  const quickEconomics=i.id==='client-knowledge-assistant';
  await page.locator('.content-tabs [data-tab=economics]').click();
  if(quickEconomics){
   await expect(page.locator('#quick-economics-results')).toBeVisible();
   await expect(page.locator('#quick-environment')).toBeVisible();
  }else{
   await expect(page.locator('.economic-results')).toContainText('ROI за 36 месяцев');
   await expect(page.locator('#pilot-budget-form [name=environment]')).toBeVisible();
  }
  await page.locator('[data-tab=quality]').click();
  await expect(page.locator('.acceptance-plan')).toBeVisible();
  await expect(page.locator('[data-metric-kind=outcome]')).toHaveCount(1);
  await expect(page.locator('.quality-metric')).toHaveCount(0);
  await page.locator('.quality-controls>summary').click();await expect(page.locator('.control-list>article')).toHaveCount(d.technical.controls.length);await expect(page.locator('.tab-content')).toContainText('Контракты обмена');
  await page.locator('[data-tab=resources]').click();await expect(page.locator('.tab-content')).toContainText('CPU');await expect(page.locator('.hardware-presets>article')).toHaveCount(3);
  await page.locator('.content-tabs [data-tab=economics]').click();
  if(quickEconomics)await page.locator('.quick-economics-team-details > summary').click();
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

test('Публичные спецификации содержат поля, а старые записи и SVG недоступны',async({request})=>{
 for(const id of ['employee-knowledge','ru-atb-loan-face-match']){
  const response=await request.get(`/data/projects/${id}.json`);
  expect(response.ok()).toBe(true);
  const specification=await response.json();
  expect(specification.id).toBe(id);
  expect(specification.stages).toEqual(contracts[id].stages);
  expect(specification).not.toHaveProperty('metrics');
  expect(specification).not.toHaveProperty('diagram');
  for(const artifact of specification.artifacts){
   expect(artifact.columns.length).toBeGreaterThan(0);
   expect(artifact).not.toHaveProperty('rows');
   expect(artifact).not.toHaveProperty('content');
  }
  for(const path of [`/data/demos/${id}.json`,`/assets/processes/${id}.svg`,`/assets/processes/${id}-mobile.svg`]){
   expect((await request.get(path)).status(),path).toBe(404);
  }
 }
});
