const bound=(v,f,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?Math.min(max,Math.max(min,Number(v))):f;
// Annual tax model for ordinary resident employment income, no deductions or exemptions.
export function annualIncomeTax(gross){let tax=0,previous=0;for(const[limit,rate]of[[2400000,.13],[5000000,.15],[20000000,.18],[50000000,.20],[Infinity,.22]]){const part=Math.max(0,Math.min(gross,limit)-previous);tax+=part*rate;previous=limit;if(gross<=limit)break}return tax}
export function grossFromNet(monthlyNet){if(!Number.isFinite(monthlyNet)||monthlyNet<0)throw Error('Invalid net salary');let lo=monthlyNet*12,hi=lo/.78;for(let i=0;i<80;i++){const mid=(lo+hi)/2;if(mid-annualIncomeTax(mid)<monthlyNet*12)lo=mid;else hi=mid}return (lo+hi)/24}
export function grossSalary(role,salaries,field='base'){const amount=role[field];return salaries.salaryBasis==='net'?grossFromNet(amount):amount}
export function normalizeEconomics(raw={},idea={}){const e=idea.economics,p=e?.people_fot;return{
 environment:['onprem','cpu','cloud'].includes(raw.environment)?raw.environment:'onprem',employees:Math.round(bound(raw.employees,p?.default_employees??10,0,100000)),
 effectMode:raw.effectMode==='cash'?'cash':'capacity',realizationRate:bound(raw.realizationRate,p?.realization_rate??0,0,1),adoption:bound(raw.adoption,p?.adoption??.7,0,1),eligibleShare:bound(raw.eligibleShare,p?.eligible_share??1,0,1),
 beforeMinutes:bound(raw.beforeMinutes,p?.baseline_minutes??10,.001,10000),afterMinutes:bound(raw.afterMinutes,p?.assisted_minutes??5,0,10000),
 processSalaryGross:bound(raw.processSalaryGross,0,0,3000000),impactEnabled:raw.impactEnabled===true,baselineLoss:bound(raw.baselineLoss,e?.money_impact.monthly_baseline_rub??0,0,1e12),lossReduction:bound(raw.lossReduction,e?.money_impact.reduction_rate??0,0,1),impactAttribution:bound(raw.impactAttribution,e?.money_impact.attribution_rate??0,0,1),
 cpuServerPrice:bound(raw.cpuServerPrice,e?.infra_cost.cpu_server_rub??600000,0,1e9),gpuPrice:bound(raw.gpuPrice,e?.infra_cost.gpu_unit_rub??900000,0,1e9),cloudBase:bound(raw.cloudBase,e?.infra_cost.cloud_base_monthly_rub??150000,0,1e9),cloudUnit:bound(raw.cloudUnit,e?.infra_cost.cloud_unit_rub??1,0,1e6),
 cpuPrefill:bound(raw.cpuPrefill,80,1,100000),cpuDecode:bound(raw.cpuDecode,8,.1,10000),cpuAsrRealtime:bound(raw.cpuAsrRealtime,.5,.01,1000)
}}
export function businessEconomics(idea,salaries,s,team,resources){
 if(!idea.economics)return null;
 const e=idea.economics,role=salaries.roles.find(r=>r.id===e.people_fot.salary_role_id);if(!role)throw Error('Missing process salary');
 const hours=e.people_fot.productive_hours_month,processGross=s.processSalaryGross||grossSalary(role,salaries)*s.salaryFactor;
 const eligible=s.monthly*s.eligibleShare,covered=Math.min(eligible,s.employees*hours*60/s.beforeMinutes),releasedHours=covered*(s.beforeMinutes-s.afterMinutes)/60*s.adoption,releasedFte=releasedHours/hours;
 const capacityValue=releasedFte*processGross*s.employerFactor,realizedPeople=s.effectMode==='cash'?capacityValue*s.realizationRate:0;
 const direct=s.impactEnabled?s.baselineLoss*s.lossReduction*s.impactAttribution:0,monthlyBenefit=realizedPeople+direct;
 const buildGross=team[e.build_cost.team_mode].monthly*e.build_cost.months,buildCost=buildGross*s.employerFactor;
 const servers=Math.max(1,Math.ceil(resources.min.cpu/32),Math.ceil(resources.min.ram/128));
 const infraCapex=s.environment==='cloud'?0:servers*s.cpuServerPrice+resources.min.gpu*s.gpuPrice;
 const infraMonthly=s.environment==='cloud'?s.cloudBase+s.monthly*s.cloudUnit:servers*e.infra_cost.monthly_operations_per_server_rub;
 const supportGross=e.run_cost.roles.reduce((sum,r)=>{const salary=salaries.roles.find(x=>x.id===r.role_id);if(!salary)throw Error('Missing support role');return sum+grossSalary(salary,salaries)*s.salaryFactor*r.fte},0);
 const supportMonthly=supportGross*s.employerFactor,licenses=e.run_cost.licenses_monthly_rub,opex=infraMonthly+supportMonthly+licenses,investment=buildCost+infraCapex;
 const months=[],setup=Math.ceil(e.build_cost.months);let cumulative=-investment,benefit36=0,payback=null;
 for(let month=1;month<=120;month++){const ramp=month<=setup?0:Math.min(1,(month-setup)/3),benefit=monthlyBenefit*ramp;cumulative+=benefit-opex;if(payback===null&&cumulative>=0)payback=month;if(month<=36){benefit36+=benefit;months.push({month,benefit,opex,net:benefit-opex,cumulative})}}
 const tco36=investment+opex*36,roi36=tco36>0?(benefit36-tco36)/tco36:null;
 const cashPerUnit=s.effectMode==='cash'?s.eligibleShare*(s.beforeMinutes-s.afterMinutes)/60/hours*s.adoption*processGross*s.employerFactor*s.realizationRate:0;
 const variablePerUnit=s.environment==='cloud'?s.cloudUnit:0,candidate=cashPerUnit>variablePerUnit?Math.ceil(Math.max(0,(opex-s.monthly*variablePerUnit-direct))/(cashPerUnit-variablePerUnit)):null;
 const staffedVolume=s.eligibleShare>0?s.employees*hours*60/s.beforeMinutes/s.eligibleShare:0,breakEvenVolume=candidate!==null&&candidate<=staffedVolume?candidate:null;
 return{processRole:role.name,processGross,eligible,covered,releasedHours,releasedFte,capacityValue,realizedPeople,direct,monthlyBenefit,annualCapacityValue:capacityValue*12,annualBenefit:monthlyBenefit*12,annualNet:(monthlyBenefit-opex)*12,buildGross,buildCost,infraCapex,infraMonthly,servers,supportGross,supportMonthly,licenses,opex,investment,tco36,benefit36,roi36,paybackMonths:payback,breakEvenVolume,months,
  formulas:{fte:'min(поток × доля ручного этапа, ёмкость сотрудников) × (AS-IS − TO-BE) / 60 / часов на FTE × внедрение',tco:'MVP gross × коэффициент работодателя + CapEx + 36 × (инфраструктура + сопровождение + лицензии)',roi:'(денежный эффект за 36 месяцев − TCO36) / TCO36',cash:'Стоимость высвобождённого времени × подтверждаемая доля экономии + отдельно атрибутированный прямой эффект'},
  note:'Сценарий без дисконтирования, индексации и налоговой оптимизации. +30% — плановый множитель, не расчёт взносов. Выделение FTE не означает увольнение. Полезность SLA и снижение рисков проверяются отдельно.'};
}
