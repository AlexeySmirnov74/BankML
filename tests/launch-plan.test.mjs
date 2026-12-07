import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildLaunchPlan} from '../assets/launch-plan.js';
import {estimate, staffing} from '../assets/model.js';

const load = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const ideas = load('ideas');
const demos = new Map(load('demos').map(demo => [demo.id, demo]));
const salaries = load('salaries');
const ideaById = id => ideas.find(item => item.id === id);
const projectPlan = id => buildLaunchPlan(ideaById(id), demos.get(id), estimate(ideaById(id), salaries).staffing);

test('Для каждого проекта есть шесть исполнимых ворот и план без загруженного демо', () => {
  const uniquePlans = new Set();
  for (const idea of ideas) {
    const plan = projectPlan(idea.id);
    for (const version of [plan, buildLaunchPlan(idea)]) {
      assert.deepEqual(version.map(step => step.number), [1,2,3,4,5,6], idea.id);
      for (const step of version) {
        assert.ok(step.lead && step.title && step.result && step.gate, idea.id);
        assert.equal(step.lead, step.actions[0].role, idea.id);
        assert.ok(step.actions.length >= 2 && step.actions.every(({role,task}) => role && task), idea.id);
        assert.ok(step.inputs.length && step.inputs.every(({from,what}) => from && what), idea.id);
      }
      assert.doesNotMatch(JSON.stringify(version), /undefined|\bNaN\b/, idea.id);
    }
    uniquePlans.add(JSON.stringify(plan));
  }
  assert.equal(uniquePlans.size, ideas.length);
});

test('План казначейства связывает срез, расчёт, отказы и ручное продолжение', () => {
  const [discovery,data,mvp,qa,pilot,decision] = projectPlan('treasury-market-briefing').map(step => JSON.stringify(step));
  assert.match(discovery, /50 сущностей/);
  assert.match(discovery, /20\.11\.2026 в 09:00 МСК/);
  assert.match(data, /published_at, received_at и access/);
  assert.match(data, /DOC-26-17 сохранить версию 3\.2/);
  assert.match(mvp, /12,5% − 12% = \+0,5 п\.п\./);
  assert.match(mvp, /долю 30%/);
  assert.match(qa, /09:05 МСК/);
  assert.match(qa, /DOC-26-99/);
  assert.match(pilot, /возврат к ручному обзору/);
  assert.match(pilot, /решение казначея/);
  assert.match(decision, /TCO за 36 месяцев/);
});

test('Входные поля, испытания и возврат отличаются между типами моделей', () => {
  const ocr = projectPlan('ru-psb-payment-scan').map(step => JSON.stringify(step));
  assert.match(ocr[1], /DOC-SUPPLIER-INVOICE-01/);
  assert.match(ocr[3], /реквизит.*изображением/);
  assert.match(ocr[4], /ручного ввода/);
  const forecast = projectPlan('ru-alfa-atm-cash-forecast').map(step => JSON.stringify(step));
  assert.match(forecast[1], /остаток_на_начало_руб/);
  assert.match(forecast[3], /backtest/);
  assert.match(forecast[4], /базовый расчёт по тому же срезу/);
  const ranking = projectPlan('ru-otp-recruitment-resume-search').map(step => JSON.stringify(step));
  assert.match(ranking[1], /sql_years/);
  assert.match(ranking[3], /NDCG/);
  assert.match(ranking[4], /утверждённую сортировку/);
});

test('Пилотный инженер совмещает QA и откат, роли выпуска остаются за переходом', () => {
  const treasury = ideaById('treasury-market-briefing');
  const planStaffing = estimate(treasury, salaries).staffing;
  const name = (phase, id) => planStaffing[phase].rows.find(row => row.id === id).name;
  const plan = projectPlan(treasury.id);
  const qa = plan[3];
  const pilot = plan[4];
  assert.ok(qa.lead.startsWith(name('pilot','ml')));
  assert.match(qa.lead, /совмещает QA на пилоте/);
  assert.ok(qa.actions.some(({role,task}) => role.startsWith(name('pilot','domain')) && /казнач/.test(task)));
  assert.ok(plan[1].lead.startsWith(name('pilot','data')));
  assert.match(plan[1].lead, /частичное участие/);
  assert.ok(pilot.actions.some(({role,task}) => role.startsWith(name('pilot','ml')) && /действующей службы платформы/.test(task)));
  assert.ok(plan.slice(0,5).flatMap(step => step.actions).every(({role}) => !role.includes(name('transition','qa')) && !role.includes(name('transition','devops'))));
  assert.ok(plan[5].inputs.some(({from}) => from === name('transition','qa') + ' · при промышленном переходе'));
  assert.ok(plan[5].inputs.some(({from}) => from === name('operations','devops') + ' · частичное участие · после выпуска'));
  const legacy = buildLaunchPlan(treasury, demos.get(treasury.id), staffing(treasury.teamProfile, salaries));
  assert.match(legacy[3].lead, /совмещает QA на пилоте/);
  assert.ok(legacy[4].actions.some(({task}) => /действующей службы платформы/.test(task)));
});

test('Профильные исполнители QA на пилоте берутся из команды проекта', () => {
  for (const [id, performer] of [['ru-psb-payment-scan','backend'], ['ru-alfa-atm-cash-forecast','scientist']]) {
    const idea = ideaById(id);
    const pilot = estimate(idea, salaries).staffing.pilot;
    const role = pilot.rows.find(row => row.id === performer);
    const step = projectPlan(id)[3];
    assert.ok(role && step.lead.startsWith(role.name), id);
    assert.match(step.lead, /совмещает QA/);
  }
});
