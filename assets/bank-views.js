import{scenarioControls,economicDetails}from'./economic-details.js';
import{money,compactMoney,num}from'./model.js';import{safe}from'./demo.js';
import{launchPlanSection,launchPlanMarkdown}from'./launch-views.js';
import{staffingMarkdown}from'./staffing-export.js';
import{discoveryMarkdown,projectDiscovery}from'./discovery.js';
import{discoveryPlanning}from'./discovery-view.js';
import{projectComparison}from'./discovery-comparison.js';
import{pilotBudgetForm}from'./pilot-budget-form.js';
import{monetaryEffectStatus}from'./economics.js';
import{pilotArchitecture}from'./pilot-architecture.js';
const block=(title,body,id)=>`<section class="content-card"${id?` id="${id}" tabindex="-1"`:''}><h2>${safe(title)}</h2>${body}</section>`;
const items=a=>`<ul class="detail-list">${a.map(s=>`<li>${safe(s)}</li>`).join('')}</ul>`;
const pct=n=>num(n*100,1)+'%';const envName={onprem:'On-Premise GPU',cpu:'CPU-only',cloud:'Корпоративное облако РФ'};
export function businessIntro(i,e){const a=i.attribution,b=e.economics;return `<section class="business-intro"><span class="eyebrow">БАНКОВСКИЙ BUSINESS CASE · ADR НА РАССМОТРЕНИИ</span><p>${safe(a.disclaimer)}</p><p class="maturity-line"><strong>${a.maturity.as_is} → ${a.maturity.to_be}</strong><span>Плановая зрелость процесса</span></p><details><summary>Источник и шкала зрелости</summary><p>${safe(a.maturity.basis)}</p><p>${a.public_source.url?`<a href="${safe(a.public_source.url)}" target="_blank" rel="noopener noreferrer">${safe(a.public_source.title)}</a>`:safe(a.public_source.title)}</p></details><div class="business-kpis"><div><span>Стоимость проекта за 3 года</span><strong>${compactMoney(b.tco36)}</strong></div><div><span>Потенциал времени</span><strong>${num(b.releasedFte,2)} FTE</strong></div><div><span>Денежный эффект / год</span><strong>${compactMoney(b.annualBenefit)}</strong></div></div><p class="artifact-note">Плановая оценка. Денежная экономия по умолчанию равна нулю. Порог объёма для Discovery: ${num(i.discovery_nogo.minimum_monthly)} ${safe(i.workload.unit)}/мес.</p><div class="demo-navigation"><button class="button primary" data-tab="economics">Настроить экономику банка</button><button class="button secondary" data-tab="requirements">Проверить Go / No-Go</button></div></section>`}
function cashFlow(e) {
 const a=[{month:0,cumulative:-e.investment},...e.months];
 const lo=Math.min(0,...a.map(x=>x.cumulative)),hi=Math.max(0,...a.map(x=>x.cumulative)),range=hi-lo||1;
 const x=m=>52+m/36*680,y=v=>20+(hi-v)/range*160;
 return `<figure class="cash-flow">
  <svg viewBox="0 0 760 215" role="img" aria-label="Накопленный денежный поток за 36 месяцев">
   <line x1="52" x2="732" y1="${y(0)}" y2="${y(0)}" stroke="#9bacc8"/>
   <polyline points="${a.map(p=>`${x(p.month)},${y(p.cumulative)}`).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="3"/>
   ${a.map(p=>`<circle cx="${x(p.month)}" cy="${y(p.cumulative)}" r="3" fill="var(--blue)"><title>Месяц ${p.month} · ${money(p.cumulative)}</title></circle>`).join('')}
   <text x="52" y="207">Старт</text><text x="650" y="207">36 месяцев</text>
  </svg>
  <figcaption>Пилот, доведение и закупка отнесены к старту. Расходы эксплуатации начинаются с промышленного запуска. Эффект растёт линейно первые три месяца работы.</figcaption>
 </figure>`;
}
export function economicResults(i,r) {
 const e=r.economics,s=r.settings,production=r.resources.recommended;
 const additionalTime=e.releasedHours<0;
 const effect=monetaryEffectStatus(r);
 return `<h3>Затраты на запуск и эксплуатацию</h3>
 <div class="economic-kpis">
  <article><span>Команда пилота</span><strong>${compactMoney(e.buildCost)}</strong><small>ФОТ с начислениями · промышленный переход ${compactMoney(e.transitionCost)}</small></article>
  <article><span>Закупка для эксплуатации</span><strong>${compactMoney(e.infraCapex)}</strong><small>${envName[s.environment]} · своих GPU ${production.gpu} шт.</small></article>
  <article><span>Эксплуатация в месяц (OpEx)</span><strong>${compactMoney(e.opex)}</strong><small>Сопровождение ${compactMoney(e.supportMonthly)} · остальное — инфраструктура и лицензии</small></article>
 </div>
 <p><strong>TCO за 36 месяцев · ${compactMoney(e.tco36)}</strong> с учётом ${num(e.operationMonths36,2)} мес. эксплуатации.</p>
 <h3>Время команды и денежный эффект</h3>
 <div class="economic-kpis">
  <article data-time-estimate><span>${additionalTime?'Дополнительное время':'Высвобождаемое время'}</span><strong>${num(Math.abs(e.releasedHours),1)} ч/мес.</strong><small>Эквивалент ${num(Math.abs(e.releasedFte),2)} FTE при ${num(i.economics.people_fot.productive_hours_month)} продуктивных ч/мес. на ставку</small></article>
  <article><span>Денежный эффект за год работы</span><strong>${effect==='assessed'?compactMoney(e.annualBenefit):effect==='invalid'?'Проверьте вводные':'Не оценён'}</strong><small>${effect==='assessed'?'Год работы после выхода на плановый эффект · до вычета OpEx':'Укажите основание в подробных вводных.'}</small></article>
  <article><span>Окупаемость от старта пилота</span><strong>${effect!=='assessed'?'Нет расчёта':e.paybackMonths===null?'Не достигается':num(e.paybackMonths)+' мес.'}</strong><small>${e.paybackMonths===null&&effect==='assessed'?'Горизонт расчёта 120 месяцев · ':''}ROI за 36 месяцев ${effect!=='assessed'||e.roi36===null?'не определён':pct(e.roi36)}</small></article>
 </div>
 <div class="economics-result-note">
  <p>Имеющаяся команда покрывает ${num(e.covered)} из ${num(e.eligible)} единиц потока с ручным этапом. Разница трудозатрат применяется к охваченному объёму с учётом доли внедрения.</p>
  <p>Денежный эквивалент этого времени — ${compactMoney(Math.abs(e.annualCapacityValue))}/год. ${s.effectMode==='capacity'?'В режиме «Резерв времени» вклад ФОТ в денежный эффект равен нулю.':`В сценарии изменения ФОТ в денежный эффект входит ${pct(s.realizationRate)} от эквивалента, или ${compactMoney(e.realizedPeople*12)}/год.`}</p>
  <p>Прямой эффект, относимый к проекту, — ${compactMoney(e.direct)}/мес.${s.errorEnabled?` Вклад изменения потерь из-за ошибок — ${compactMoney(e.riskBenefit)}/мес.`:''}</p>
 </div>
 <details class="cash-table accepted-result-cost">
  <summary>Как посчитать стоимость принятого результата</summary>
  <p>Возьмите все затраты проекта за 36 месяцев от старта пилота. В текущей смете TCO составляет <strong>${money(e.tco36)}</strong> и включает пилот, промышленный переход, закупку, инфраструктуру, сопровождение и лицензии.</p>
  <p>Добавьте затраты этого процесса сверх сметы за тот же период. Учтите работу сотрудников с начислениями, ручную проверку, исправления и повторную обработку в части, которая ещё не включена в TCO.</p>
  <p>Из журнала целевой системы или реестра приёмки возьмите количество фактически принятых результатов за те же 36 месяцев. Выберите бизнес-единицу, например заявку или документ, зафиксируйте критерии качества и считайте каждый объект один раз после финальной приёмки.</p>
  <p class="formula-box">Стоимость принятого результата = (TCO + затраты процесса сверх сметы) / число принятых результатов за тот же период</p>
  <p>Для расчёта нужен ненулевой счётчик принятых результатов. До первых замеров проверьте, где фиксируются приёмка и идентификатор объекта.</p>
 </details>
 ${effect==='unassessed'?'<p class="artifact-note">Пока денежный эффект не оценён, график и финансовые сценарии показывают поток расходов.</p>':''}
 ${cashFlow(e)}${economicDetails(r)}
 <details class="cash-table">
  <summary>Денежный поток по месяцам и формулы</summary>
  <p>Вложения на старте — ${money(e.investment)}. Производственная эксплуатация начинается по истечении ${num(e.productionStartMonths,2)} мес.</p>
  <p class="formula-box">${safe(e.formulas.fte)}<br>${safe(e.formulas.tco)}<br>${safe(e.formulas.roi)}</p>
  <div class="table-scroll"><table><thead><tr><th>Месяц</th><th>Эффект</th><th>OpEx</th><th>Накопленный поток</th></tr></thead>
  <tbody>${e.months.map(p=>`<tr><td>${p.month}</td><td>${money(p.benefit)}</td><td>${money(p.opex)}</td><td>${money(p.cumulative)}</td></tr>`).join('')}</tbody></table></div>
 </details>
 <div class="econ-breakdown">
  <p><b>Сопровождение с начислениями</b> — ${compactMoney(e.supportMonthly)}/мес. <b>Инфраструктура</b> — ${compactMoney(e.infraMonthly)}/мес. <b>Лицензии</b> — ${compactMoney(e.licenses)}/мес.</p>
  <p><b>Минимальный объём для покрытия OpEx</b> — ${e.breakEvenVolume===null?'не определяется при текущих допущениях':e.breakEvenVolume===0?'постоянные расходы покрывает прямой эффект':num(e.breakEvenVolume)+' '+safe(i.workload.unit)+'/мес. при неизменных ресурсах'}. Чтобы проверить влияние фактического объёма на затраты и эффект, измените его в калькуляторе. Ресурсы пересчитаются вместе с объёмом.</p>
  <p>${safe(e.note)}</p>
 </div>`;
}
export function economicsView(i,r) {
 const s=r.settings,e=r.economics,p=i.economics.people_fot;
 const audio=i.workload.kind==='audio',volumeLabel=audio?'Объём аудио, мин/мес.':`Объём в месяц (${i.workload.unit})`;
 const field=(key,label,min,max,step=1,percent=false,description='')=>`<label class="economic-field">${safe(label)}<input type="number" data-econ="${key}" ${percent?'data-percent':''} ${description?`aria-describedby="${description}"`:''} min="${min}" max="${max}" step="${step}" value="${percent?numRaw(s[key]*100):s[key]}"></label>`;
 const range=(key,label,min,max,step=1)=>`<label class="economic-field economic-range">${safe(label)}<span><input type="range" data-econ="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}"><input type="number" aria-label="${safe(label)} — точное значение" data-econ="${key}" min="${min}" max="${key==='monthly'?1000000000:max}" step="${step}" value="${s[key]}"></span></label>`;
 return block('Калькулятор затрат и эффекта',`
 <p>Оцените затраты для своего потока и контура. Допущения о времени, окладах, ошибках и денежном эффекте доступны в подробных вводных.</p>
 ${pilotBudgetForm(i,s)}
 <details class="economic-full">
 <summary>Подробные вводные и денежный эффект</summary>
 <p>${safe(i.economics.basis)}</p>
 <div class="economic-inputs">
  ${range('monthly',volumeLabel,0,Math.max(100000,s.monthly*5),Math.max(1,Math.floor(s.monthly/1000)))}
  ${range('employees','Сотрудников в процессе',0,Math.max(300,s.employees),1)}
 </div>
 <h3>Трудозатраты на единицу потока</h3>
 <p id="processing-time-unit">${audio?'Введите время работы сотрудника в минутах на одну минуту исходного аудио.':'Введите время работы сотрудника в минутах на одну единицу из поля объёма.'}</p>
 <div class="economic-inputs">
  ${field('beforeMinutes','В текущем процессе, мин',.001,10000,'any',false,'processing-time-unit processing-time-method')}
  ${field('afterMinutes','С ИИ и проверкой сотрудником, мин',0,10000,'any',false,'processing-time-unit processing-time-method')}
 </div>
 <div id="processing-time-method" class="artifact-note">
  <p><strong>Сценарное допущение.</strong> Начальные оценки справочника — ${num(p.baseline_minutes,3)} мин в текущем процессе и ${num(p.assisted_minutes,3)} мин с ИИ.</p>
  <p><strong>Замерить до пилота.</strong> Возьмите сопоставимую выборку и разделите суммарное время сотрудников на её объём. Сначала замерьте текущий процесс. На первых прогонах прототипа включите ручную проверку, исправления и разбор исключений.</p>
 </div>
 <div class="economic-inputs">
  <label class="economic-field">Вариант контура<select data-econ="environment">${Object.entries(envName).map(([v,n])=>`<option value="${v}" ${s.environment===v?'selected':''}>${n}</option>`).join('')}</select></label>
  <label class="economic-field">Как учитывать время команды<select data-econ="effectMode"><option value="capacity" ${s.effectMode==='capacity'?'selected':''}>Резерв времени</option><option value="cash" ${s.effectMode==='cash'?'selected':''}>Сценарий изменения ФОТ</option></select></label>
 </div>
 <details class="economic-assumptions">
  <summary>Уточнить зарплаты, стоимость контура и денежный эффект</summary>
  <div class="economic-inputs">
   ${field('eligibleShare','Доля потока с ручным этапом, %',0,100,1,true)}
   ${field('adoption','Доля внедрения, %',0,100,1,true)}
   ${field('realizationRate','Доля времени с изменением затрат на ФОТ, %',0,100,1,true)}
   ${field('processSalaryGross','Оклад сотрудника до НДФЛ, ₽/мес. (0 — из модели)',0,3000000,1000)}
   ${field('cpuServerPrice','Цена CPU-сервера, ₽',0,1000000000,10000)}
   ${field('gpuPrice','Цена одной GPU, ₽',0,1000000000,10000)}
   ${field('cloudBase','Фиксированная плата за облако, ₽/мес.',0,1000000000,10000)}
   ${field('cloudUnit','Облако, ₽ за единицу потока',0,1000000,.01)}
   ${field('cpuPrefill','CPU, входных токенов/с на процесс',1,100000,1)}
   ${field('cpuDecode','CPU, выходных токенов/с на процесс',.1,10000,.1)}
   ${field('cpuAsrRealtime','ASR на CPU, коэффициент реального времени',.01,1000,.1)}
   ${field('baselineLoss','База прямого эффекта, ₽/мес.',0,1000000000000,10000)}
   ${field('lossReduction','Снижение потерь / прирост маржи, %',0,100,1,true)}
   ${field('impactAttribution','Доля эффекта, относимая к проекту, %',0,100,1,true)}
  </div>
  <label class="economic-checkbox"><input type="checkbox" data-econ="impactEnabled" ${s.impactEnabled?'checked':''}>Учитывать прямой эффект · ${safe(i.economics.money_impact.driver)}</label>
  <p class="artifact-note">В расчёте для роли «${safe(e.processRole)}» используется ${money(e.processGross)} до НДФЛ. Начисления работодателя рассчитываются по коэффициенту сценария. <a href="https://www.nalog.gov.ru/rn77/ifns/imns77_29/events/16676971/" target="_blank" rel="noopener noreferrer">Шкала НДФЛ ФНС</a>. <a href="https://www.nalog.gov.ru/rn77/news/activities_fts/16577139/" target="_blank" rel="noopener noreferrer">Порядок расчёта страховых взносов</a>.</p>
  <p class="artifact-note">Уточните цены по коммерческим предложениям и замерьте скорость на выбранном оборудовании при плановом потоке.</p>
 </details>
 ${scenarioControls(s)}
 </details>
 <div class="economic-results" aria-live="polite">${economicResults(i,r)}</div>`,'budget-calculator');
}
const numRaw=v=>Number(v.toFixed(5));
export function discoveryPlanView(i,demo,staffing,expanded=false) {
 const discovery=projectDiscovery(i,demo);
 const {assessment}=discovery;
 const conditionNames={VOLUME:'Объём',EVIDENCE:'Контрольная выборка',INPUT:'Критичные данные',OWNER_SECURITY:'Ответственные и доступы'};
 return discoveryPlanning(discovery)+launchPlanSection(i,demo,staffing,expanded)+
  `<details class="discovery-conditions content-card"${expanded?' open':''}>
   <summary>Условия для старта и остановки</summary>
   ${assessment.prerequisite?`<p><b>До пилота.</b> ${safe(assessment.prerequisite)}${assessment.stop?` <b>Условие остановки.</b> ${safe(assessment.stop)}` : ''}</p>` : ''}
   <div class="stop-factors">${i.discovery_nogo.stop_factors.map(f=>`<article><h3>${safe(conditionNames[f.code]||f.code)}</h3><p>${safe(f.condition)}</p><small>${safe(f.reason)}</small></article>`).join('')}</div>
   ${discovery.steps?.length?'':`<p>${safe(assessment.decision)}</p>`}
  </details>`+
  block('Архитектурное решение на рассмотрении',`
   <p><b>Контекст</b> — ${safe(i.adr.context)}</p>
   <p><b>Решение</b> — ${safe(i.adr.decision)}</p>
   <h3>Альтернативы</h3>${items(i.adr.alternatives)}
   <h3>Последствия</h3>${items(i.adr.consequences)}
   <p><b>Откат</b> — ${safe(i.adr.rollback)}</p>
   <h3>Открытые вопросы</h3>${items(i.adr.open_questions)}`);
}
function pilotArchitectureDetails(profile) {
 return [
  ['Минимальные подключения',profile.integration],
  ['Что замерить',profile.measurement],
  ['Действия при отказе',profile.fallback]
 ];
}
export function architectureBankView(i,r,project) {
 const a=i.architecture_ru, profile=pilotArchitecture(project);
 const integrationView=profile
  ? block('Как собрать пилот', `<p class="assurance-note">${safe(profile.path)}</p><dl class="spec-description">${pilotArchitectureDetails(profile).map(([label, text])=>`<div><dt>${safe(label)}</dt><dd>${safe(text)}</dd></div>`).join('')}</dl>`)
  : `<details class="content-card"><summary>Варианты интеграций банка</summary><p>${safe(a.boundary)}</p><div class="bank-integrations">${a.integrations.map(x=>`<article><h3>${safe(x.layer)}</h3><p><b>${safe(x.examples.join(' · '))}</b></p><p>${safe(x.direction)}</p><p>${safe(x.controls)}</p></article>`).join('')}</div></details>`;
 return integrationView+block('Три конфигурации для обсуждения',`<p>${safe(a.sizing_note)}</p><div class="hardware-presets">${a.hardware_presets.map(p=>`<article><h3>${safe(p.name)}</h3><strong>${p.cpu} vCPU · ${p.ram_gb} GB RAM · ${p.gpu_min===p.gpu_max?p.gpu_min:p.gpu_min+'–'+p.gpu_max} GPU</strong><p>${safe(p.gpu_description)}</p><p><b>Модели:</b> ${safe(p.models)}</p><p><b>Запуск:</b> ${safe(p.engine)}</p><p>${safe(p.suitable_for)}</p><p class="artifact-note">${safe(p.limitations)}</p></article>`).join('')}</div><p class="stage-check">Выбран ${envName[r.settings.environment]}. По текущим допущениям: ${num(r.resources.min.cpu)} vCPU, ${num(r.resources.min.ram)} GB RAM, ${r.resources.min.gpu} собственных GPU.${r.settings.environment==='cloud'?' Ускорители и SLA облачного сервиса — по договору.':''}</p>`);
}
export function complianceBankView(i){const c=i.compliance_bank_ru;return block('Комплаенс и ИБ банка РФ',`<p>${safe(c.legal_review)}</p>${[['Периметр',c.perimeter],['Персональные данные',c.personal_data],['Банковская тайна',c.bank_secrecy],['Применимость 115-ФЗ',c.aml_applicability],['Ролевой доступ',c.rbac],['Границы автономности',c.autonomy],['Основания выводов',c.evidence],[i.workload.llmShare>0?'Недоверенные документы':'Валидация входных данных',c.prompt_injection]].map(([k,v])=>`<div class="compliance-item"><h3>${k}</h3><p>${safe(v)}</p></div>`).join('')}<h3>Маскирование и псевдонимы</h3>${items(c.pii_controls)}<div class="table-scroll"><table><thead><tr><th>Метрика</th><th>Плановый порог</th><th>Как проверяем</th></tr></thead><tbody>${c.evals.map(m=>`<tr><td>${safe(m.metric)}</td><td>${safe(m.target)}</td><td>${safe(m.method)}</td></tr>`).join('')}</tbody></table></div><ul class="source-list">${c.references.map(s=>`<li><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${safe(s.title)}</a><span>Проверено ${s.checked_at}; применимость подтверждает банк.</span></li>`).join('')}</ul>`)}
export function bankBrief(i,r,demo) {
 const e=r.economics,s=r.settings;
 const effect=monetaryEffectStatus(r);
 const discovery=projectDiscovery(i,demo);
 const profile=pilotArchitecture(demo);
 return [
  '', '## Банковский Business Case и ADR', i.attribution.disclaimer,
  `План зрелости · ${i.attribution.maturity.as_is} → ${i.attribution.maturity.to_be}. ${i.attribution.maturity.basis}`,
  '', '## Плановая экономика',
  `Контур ${envName[s.environment]}. Сотрудников ${s.employees}. Доля ручного этапа ${pct(s.eligibleShare)}.`,
  `Команда пилота с начислениями ${money(e.buildCost)}. Доведение ${money(e.transitionCost)}. CapEx ${money(e.infraCapex)}. OpEx ${money(e.opex)}/мес. TCO36 ${money(e.tco36)}.`,
  `Потенциал ${num(e.releasedFte,2)} FTE. Учтённая денежная экономия ФОТ ${money(e.realizedPeople)}/мес. Прямой эффект ${money(e.direct)}/мес.`,
  `Пилот ${num(s.buildMonths,2)} мес. Эксплуатация начинается через ${num(e.productionStartMonths,2)} мес. NPV36 при ставке ${pct(s.discountRate)} — ${e.npv36===null?'не определён':money(e.npv36)}.`,
  effect==='assessed'?`ROI36 ${e.roi36===null?'не определён':pct(e.roi36)}. Окупаемость ${e.paybackMonths===null?'не достигается за 120 мес.':e.paybackMonths+' мес.'}.`
    :effect==='invalid'?'Денежный эффект. Проверьте вводные.':'Денежный эффект ещё не оценён. NPV отражает поток расходов.',
  e.note,
  '', '## Команда и ФОТ', ...staffingMarkdown(r.staffing),
  '', ...discoveryMarkdown(discovery,projectComparison(i,discovery,r)),
  '', '## Discovery и условия остановки', i.discovery_nogo.why_ai_needed,
  ...i.discovery_nogo.stop_factors.map(f=>`- ${f.code} · ${f.condition}. ${f.reason}`),
  '', '## Этапы запуска и условия перехода', ...launchPlanMarkdown(i,demo,r.staffing),
  '', '## Архитектура РФ', i.architecture_ru.boundary,
  ...(profile ? [profile.path, ...pilotArchitectureDetails(profile).map(([label,text])=>`- ${label}. ${text}`)]
    : i.architecture_ru.integrations.map(x=>`- ${x.layer} · ${x.examples.join(', ')}. ${x.controls}`)),
  ...i.architecture_ru.hardware_presets.map(p=>`- ${p.name} · ${p.cpu} CPU / ${p.ram_gb} GB / ${p.gpu_min}–${p.gpu_max} GPU. ${p.models}. ${p.limitations}`),
  '', '## ИБ и комплаенс', i.compliance_bank_ru.legal_review, i.compliance_bank_ru.perimeter, i.compliance_bank_ru.personal_data, i.compliance_bank_ru.autonomy,
  ...i.compliance_bank_ru.references.map(x=>`- ${x.title} · ${x.url}`),
  '', '## ADR', i.adr.decision,
  ...i.adr.alternatives.map(x=>'- Альтернатива — '+x),
  ...i.adr.consequences.map(x=>'- Последствие — '+x),
  i.adr.rollback
 ].join('\n');
}
