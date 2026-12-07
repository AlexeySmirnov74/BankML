import{scenarioControls,economicDetails}from'./economic-details.js';
import{money,compactMoney,num}from'./model.js';import{safe}from'./demo.js';
import{launchPlanSection,launchPlanMarkdown}from'./launch-views.js';
import{staffingMarkdown}from'./staffing-export.js';
const block=(title,body,id)=>`<section class="content-card"${id?` id="${id}" tabindex="-1"`:''}><h2>${safe(title)}</h2>${body}</section>`;
const items=a=>`<ul class="detail-list">${a.map(s=>`<li>${safe(s)}</li>`).join('')}</ul>`;
const pct=n=>num(n*100,1)+'%';const envName={onprem:'On-Premise GPU',cpu:'CPU-only',cloud:'Корпоративное облако РФ'};
export function businessIntro(i,e){const a=i.attribution,b=e.economics;return `<section class="business-intro"><span class="eyebrow">БАНКОВСКИЙ BUSINESS CASE · ADR НА РАССМОТРЕНИИ</span><p>${safe(a.disclaimer)}</p><p class="maturity-line"><strong>${a.maturity.as_is} → ${a.maturity.to_be}</strong><span>Плановая зрелость процесса</span></p><details><summary>Источник и шкала зрелости</summary><p>${safe(a.maturity.basis)}</p><p>${a.public_source.url?`<a href="${safe(a.public_source.url)}" target="_blank" rel="noopener noreferrer">${safe(a.public_source.title)}</a>`:safe(a.public_source.title)}</p></details><div class="business-kpis"><div><span>Стоимость проекта за 3 года</span><strong>${compactMoney(b.tco36)}</strong></div><div><span>Потенциал времени</span><strong>${num(b.releasedFte,2)} FTE</strong></div><div><span>Денежный эффект / год</span><strong>${compactMoney(b.annualBenefit)}</strong></div></div><p class="artifact-note">Учебный сценарий. По умолчанию высвобождённое время не считается денежной экономией. Порог объёма для Discovery: ${num(i.discovery_nogo.minimum_monthly)} ${safe(i.workload.unit)}/мес.</p><div class="demo-navigation"><button class="button primary" data-tab="economics">Настроить экономику банка</button><button class="button secondary" data-tab="requirements">Проверить Go / No-Go</button></div></section>`}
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
  <figcaption>Пилот, доведение и закупка отнесены к старту. Расходы эксплуатации и эффект возникают после перехода. Эффект нарастает три месяца.</figcaption>
 </figure>`;
}
export function economicResults(i,r) {
 const e=r.economics,s=r.settings,production=r.resources.recommended;
 return `<div class="economic-kpis">
  <article><span>Пилот и доведение</span><strong>${compactMoney(e.buildCost+e.transitionCost)}</strong><small>Пилот ${compactMoney(e.buildCost)} · переход ${compactMoney(e.transitionCost)}</small></article>
  <article><span>Закупка для эксплуатации</span><strong>${compactMoney(e.infraCapex)}</strong><small>${envName[s.environment]} · своих GPU ${production.gpu} шт.</small></article>
  <article><span>Ежемесячный OpEx</span><strong>${compactMoney(e.opex)}</strong><small>Контур, сопровождение и лицензии после запуска</small></article>
  <article><span>TCO за 36 месяцев</span><strong>${compactMoney(e.tco36)}</strong><small>От старта пилота · ${num(e.operationMonths36,2)} мес. эксплуатации</small></article>
  <article><span>Эффект за год работы</span><strong>${compactMoney(e.annualBenefit)}</strong><small>После нарастания эффекта · до вычета OpEx</small></article>
  <article><span>Окупаемость от старта</span><strong>${e.paybackMonths===null?'Не достигается':num(e.paybackMonths)+' мес.'}</strong><small>${e.paybackMonths===null?'Нет пересечения за 120 месяцев':e.paybackMonths>36?'Позже трёхлетнего горизонта':'С учётом времени пилота и перехода'}</small></article>
 </div>
 <div class="economics-result-note">
  <strong>ROI за 3 года · ${e.roi36===null?'не определён':pct(e.roi36)}</strong>
  <p>Потенциал ${num(e.releasedHours,1)} ч/мес. или ${num(e.releasedFte,2)} FTE. Стоимость времени — ${compactMoney(e.annualCapacityValue)}/год. Учтённая денежная экономия ФОТ — ${compactMoney(e.realizedPeople*12)}/год.</p>
  <p>Прямой атрибутированный эффект — ${compactMoney(e.direct)}/мес. ${s.impactEnabled?'Включён по вашим допущениям.':'Выключен.'}</p>
  <p>Имеющаяся команда покрывает ${num(e.covered)} из ${num(e.eligible)} операций ручного этапа. Это ограничивает расчёт высвобождения FTE.</p>
 </div>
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
  <p><b>Минимальный объём для покрытия OpEx</b> — ${e.breakEvenVolume===null?'не определяется при текущих допущениях':e.breakEvenVolume===0?'постоянные расходы покрывает прямой эффект':num(e.breakEvenVolume)+' '+safe(i.workload.unit)+'/мес. при неизменных ресурсах'}. При новом объёме уточните ресурсы.</p>
  <p>${safe(e.note)}</p>
 </div>`;
}
export function economicsView(i,r){const s=r.settings,e=r.economics;
 const field=(key,label,min,max,step=1,percent=false)=>`<label class="economic-field">${safe(label)}<input type="number" data-econ="${key}" ${percent?'data-percent':''} min="${min}" max="${max}" step="${step}" value="${percent?numRaw(s[key]*100):numRaw(s[key])}"></label>`;
 const range=(key,label,min,max,step=1)=>`<label class="economic-field economic-range">${safe(label)}<span><input type="range" data-econ="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}"><input type="number" aria-label="${safe(label)} — точное значение" data-econ="${key}" min="${min}" max="${key==='monthly'?1000000000:max}" step="${step}" value="${s[key]}"></span></label>`;
 return block('Калькулятор экономического эффекта для вашего банка',`<p>${safe(i.economics.basis)}</p><div class="economic-inputs">${range('employees','Сотрудников в процессе',0,Math.max(300,s.employees),1)}${range('monthly',i.workload.kind==='audio'?'Минут аудио в месяц':'Объём операций / задач в месяц',0,Math.max(100000,s.monthly*5),Math.max(1,Math.floor(s.monthly/1000)))}<label class="economic-field">Вариант контура<select data-econ="environment">${Object.entries(envName).map(([v,n])=>`<option value="${v}" ${s.environment===v?'selected':''}>${n}</option>`).join('')}</select></label><label class="economic-field">Какой эффект учитываем<select data-econ="effectMode"><option value="capacity" ${s.effectMode==='capacity'?'selected':''}>Пропускная способность, без сокращения ФОТ</option><option value="cash" ${s.effectMode==='cash'?'selected':''}>Денежная экономия ФОТ — сценарий</option></select></label></div><details class="economic-assumptions"><summary>Уточнить время, зарплаты, стоимость контура и эффект</summary><div class="economic-inputs">${field('beforeMinutes','AS-IS: минут на единицу ручного этапа',.001,10000,.1)}${field('afterMinutes','TO-BE: минут, включая проверку человеком',0,10000,.1)}${field('eligibleShare','Доля потока с ручным этапом, %',0,100,1,true)}${field('adoption','Доля внедрения, %',0,100,1,true)}${field('realizationRate','Доля времени с денежной экономией ФОТ, %',0,100,1,true)}${field('processSalaryGross','Оклад сотрудника gross, ₽/мес. (0 — из модели)',0,3000000,1000)}${field('cpuServerPrice','Цена CPU-сервера, ₽',0,1000000000,10000)}${field('gpuPrice','Цена одной GPU, ₽',0,1000000000,10000)}${field('cloudBase','Облако: фиксированная плата, ₽/мес.',0,1000000000,10000)}${field('cloudUnit','Облако: ₽ за единицу потока',0,1000000,.01)}${field('cpuPrefill','CPU: input токенов/с на процесс',1,100000,1)}${field('cpuDecode','CPU: output токенов/с на процесс',.1,10000,.1)}${field('cpuAsrRealtime','CPU ASR: коэффициент реального времени',.01,1000,.1)}${field('baselineLoss','База прямого эффекта, ₽/мес.',0,1000000000000,10000)}${field('lossReduction','Снижение потерь / прирост маржи, %',0,100,1,true)}${field('impactAttribution','Доля эффекта, относимая к проекту, %',0,100,1,true)}</div><label class="economic-checkbox"><input type="checkbox" data-econ="impactEnabled" ${s.impactEnabled?'checked':''}>Учитывать прямой эффект: ${safe(i.economics.money_impact.driver)}</label><p class="artifact-note">Оклад по умолчанию: ${safe(e.processRole)}, ${money(e.processGross)} gross. Данные salaries.json уже gross; повторной конвертации net → gross нет. +30% — плановая надбавка. Для net используется среднегодовая модель НДФЛ без вычетов. <a href="https://www.nalog.gov.ru/rn77/ifns/imns77_29/events/16676971/" target="_blank" rel="noopener noreferrer">Шкала НДФЛ: ФНС</a>. <a href="https://www.nalog.gov.ru/rn77/news/activities_fts/16577139/" target="_blank" rel="noopener noreferrer">Фактические взносы зависят от базы и тарифа</a>.</p><p class="artifact-note">Цены и скорости — учебные допущения. Нужны коммерческие предложения и замеры выбранного оборудования; минимальный CPU-only вариант может не выдержать большой поток.</p></details>${scenarioControls(s)}<div class="economic-results" aria-live="polite">${economicResults(i,r)}</div>`,'budget-calculator');
}
const numRaw=v=>Number(v.toFixed(5));
export function discoveryPlanView(i,demo,staffing,expanded=false) {
 return launchPlanSection(i,demo,staffing,expanded)+
  block('Discovery и решение о пилоте',`
   <p>${safe(i.discovery_nogo.why_ai_needed)}</p>
   <p><b>Базовый метод</b> — ${safe(i.discovery_nogo.baseline_alternative)}</p>
   <div class="stop-factors">${i.discovery_nogo.stop_factors.map(f=>`<article><h3>${safe(f.code)} · No-Go</h3><p>${safe(f.condition)}</p><small>${safe(f.reason)}</small></article>`).join('')}</div>
   <p>${safe(i.discovery_nogo.decision_rule)}</p>`)+
  block('Архитектурное решение на рассмотрении',`
   <p><b>Контекст</b> — ${safe(i.adr.context)}</p>
   <p><b>Решение</b> — ${safe(i.adr.decision)}</p>
   <h3>Альтернативы</h3>${items(i.adr.alternatives)}
   <h3>Последствия</h3>${items(i.adr.consequences)}
   <p><b>Откат</b> — ${safe(i.adr.rollback)}</p>
   <h3>Открытые вопросы</h3>${items(i.adr.open_questions)}`);
}
export function architectureBankView(i,r){const a=i.architecture_ru;return block('Банковский ландшафт РФ',`<p>${safe(a.boundary)}</p><div class="bank-integrations">${a.integrations.map(x=>`<article><h3>${safe(x.layer)}</h3><p><b>${safe(x.examples.join(' · '))}</b></p><p>${safe(x.direction)}</p><p>${safe(x.controls)}</p></article>`).join('')}</div>`)+block('Три конфигурации для обсуждения',`<p>${safe(a.sizing_note)}</p><div class="hardware-presets">${a.hardware_presets.map(p=>`<article><h3>${safe(p.name)}</h3><strong>${p.cpu} vCPU · ${p.ram_gb} GB RAM · ${p.gpu_min===p.gpu_max?p.gpu_min:p.gpu_min+'–'+p.gpu_max} GPU</strong><p>${safe(p.gpu_description)}</p><p><b>Модели:</b> ${safe(p.models)}</p><p><b>Запуск:</b> ${safe(p.engine)}</p><p>${safe(p.suitable_for)}</p><p class="artifact-note">${safe(p.limitations)}</p></article>`).join('')}</div><p class="stage-check">Выбран ${envName[r.settings.environment]}. По текущим допущениям: ${num(r.resources.min.cpu)} vCPU, ${num(r.resources.min.ram)} GB RAM, ${r.resources.min.gpu} собственных GPU.${r.settings.environment==='cloud'?' Ускорители и SLA облачного сервиса — по договору.':''}</p>`)}
export function complianceBankView(i){const c=i.compliance_bank_ru;return block('Комплаенс и ИБ банка РФ',`<p>${safe(c.legal_review)}</p>${[['Периметр',c.perimeter],['Персональные данные',c.personal_data],['Банковская тайна',c.bank_secrecy],['Применимость 115-ФЗ',c.aml_applicability],['Ролевой доступ',c.rbac],['Границы автономности',c.autonomy],['Основания выводов',c.evidence],[i.workload.llmShare>0?'Недоверенные документы':'Валидация входных данных',c.prompt_injection]].map(([k,v])=>`<div class="compliance-item"><h3>${k}</h3><p>${safe(v)}</p></div>`).join('')}<h3>Маскирование и псевдонимы</h3>${items(c.pii_controls)}<div class="table-scroll"><table><thead><tr><th>Метрика</th><th>Плановый порог</th><th>Как проверяем</th></tr></thead><tbody>${c.evals.map(m=>`<tr><td>${safe(m.metric)}</td><td>${safe(m.target)}</td><td>${safe(m.method)}</td></tr>`).join('')}</tbody></table></div><ul class="source-list">${c.references.map(s=>`<li><a href="${safe(s.url)}" target="_blank" rel="noopener noreferrer">${safe(s.title)}</a><span>Проверено ${s.checked_at}; применимость подтверждает банк.</span></li>`).join('')}</ul>`)}
export function bankBrief(i,r,demo) {
 const e=r.economics,s=r.settings;
 return [
  '', '## Банковский Business Case и ADR', i.attribution.disclaimer,
  `План зрелости · ${i.attribution.maturity.as_is} → ${i.attribution.maturity.to_be}. ${i.attribution.maturity.basis}`,
  '', '## Плановая экономика',
  `Контур ${envName[s.environment]}. Сотрудников ${s.employees}. Доля ручного этапа ${pct(s.eligibleShare)}.`,
  `Пилот ${money(e.buildCost)}. Доведение ${money(e.transitionCost)}. CapEx ${money(e.infraCapex)}. OpEx ${money(e.opex)}/мес. TCO36 ${money(e.tco36)}.`,
  `Потенциал ${num(e.releasedFte,2)} FTE. Учтённая денежная экономия ФОТ ${money(e.realizedPeople)}/мес. Прямой эффект ${money(e.direct)}/мес.`,
  `Пилот ${num(s.buildMonths,2)} мес. Эксплуатация начинается через ${num(e.productionStartMonths,2)} мес. NPV36 при ставке ${pct(s.discountRate)} — ${e.npv36===null?'не определён':money(e.npv36)}.`,
  `ROI36 ${e.roi36===null?'не определён':pct(e.roi36)}. Окупаемость ${e.paybackMonths===null?'не достигается за 120 мес.':e.paybackMonths+' мес.'}.`,
  e.note,
  '', '## Команда и ФОТ', ...staffingMarkdown(r.staffing),
  '', '## Discovery и условия остановки', i.discovery_nogo.why_ai_needed,
  ...i.discovery_nogo.stop_factors.map(f=>`- ${f.code} · ${f.condition}. ${f.reason}`),
  '', '## Этапы запуска и условия перехода', ...launchPlanMarkdown(i,demo,r.staffing),
  '', '## Архитектура РФ', i.architecture_ru.boundary,
  ...i.architecture_ru.integrations.map(x=>`- ${x.layer} · ${x.examples.join(', ')}. ${x.controls}`),
  ...i.architecture_ru.hardware_presets.map(p=>`- ${p.name} · ${p.cpu} CPU / ${p.ram_gb} GB / ${p.gpu_min}–${p.gpu_max} GPU. ${p.models}. ${p.limitations}`),
  '', '## ИБ и комплаенс', i.compliance_bank_ru.legal_review, i.compliance_bank_ru.perimeter, i.compliance_bank_ru.personal_data, i.compliance_bank_ru.autonomy,
  ...i.compliance_bank_ru.references.map(x=>`- ${x.title} · ${x.url}`),
  '', '## ADR', i.adr.decision,
  ...i.adr.alternatives.map(x=>'- Альтернатива — '+x),
  ...i.adr.consequences.map(x=>'- Последствие — '+x),
  i.adr.rollback
 ].join('\n');
}
