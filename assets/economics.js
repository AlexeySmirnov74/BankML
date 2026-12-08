const bound=(v,f,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?Math.min(max,Math.max(min,Number(v))):f;

export const quickEconomicsProjectId = 'client-knowledge-assistant';
export const quickEconomicsCashLabels = Object.freeze({
  overtime: 'Сокращение оплачиваемых переработок',
  vendor: 'Снижение расходов на внешний контакт-центр',
  hiring: 'Пересмотр плана найма',
  other: 'Другое сокращение расходов на ФОТ',
});
export const quickEconomicsCashBases = Object.freeze(Object.keys(quickEconomicsCashLabels));
export const quickEconomicsMessageRatio = Object.freeze({default: 2, min: 1, max: 100});
// Annual tax model for ordinary resident employment income, no deductions or exemptions.
export function annualIncomeTax(gross){let tax=0,previous=0;for(const[limit,rate]of[[2400000,.13],[5000000,.15],[20000000,.18],[50000000,.20],[Infinity,.22]]){const part=Math.max(0,Math.min(gross,limit)-previous);tax+=part*rate;previous=limit;if(gross<=limit)break}return tax}
export function grossFromNet(monthlyNet){if(!Number.isFinite(monthlyNet)||monthlyNet<0)throw Error('Invalid net salary');let lo=monthlyNet*12,hi=lo/.78;for(let i=0;i<80;i++){const mid=(lo+hi)/2;if(mid-annualIncomeTax(mid)<monthlyNet*12)lo=mid;else hi=mid}return (lo+hi)/24}
export function grossSalary(role,salaries,field='base'){const amount=role[field];return salaries.salaryBasis==='net'?grossFromNet(amount):amount}
export function normalizeEconomics(raw={},idea={}){
 const e=idea.economics,p=e?.people_fot;
 const quick=idea.id===quickEconomicsProjectId;
 const quickCashBasis=quickEconomicsCashBases.includes(raw.quickCashBasis)?raw.quickCashBasis:'';
 const realizationRate=bound(raw.realizationRate,p?.realization_rate??0,0,1);
 const canEstimateCash=!quick||Boolean(quickCashBasis&&realizationRate>0);
 return{
 environment:['onprem','cpu','cloud'].includes(raw.environment)?raw.environment:'onprem',employees:Math.round(bound(raw.employees,p?.default_employees??10,0,100000)),
 effectMode:raw.effectMode==='cash'&&canEstimateCash?'cash':'capacity',realizationRate,adoption:bound(raw.adoption,p?.adoption??.7,0,1),eligibleShare:bound(raw.eligibleShare,p?.eligible_share??1,0,1),
 ...(quick ? {messagesPerInquiry:bound(raw.messagesPerInquiry,quickEconomicsMessageRatio.default,quickEconomicsMessageRatio.min,quickEconomicsMessageRatio.max),quickCashBasis} : {}),
 beforeMinutes:bound(raw.beforeMinutes,p?.baseline_minutes??10,.001,10000),afterMinutes:bound(raw.afterMinutes,p?.assisted_minutes??5,0,10000),
 processSalaryGross:bound(raw.processSalaryGross,0,0,3000000),impactEnabled:raw.impactEnabled===true,baselineLoss:bound(raw.baselineLoss,e?.money_impact.monthly_baseline_rub??0,0,1e12),lossReduction:bound(raw.lossReduction,e?.money_impact.reduction_rate??0,0,1),impactAttribution:bound(raw.impactAttribution,e?.money_impact.attribution_rate??0,0,1),
 cpuServerPrice:bound(raw.cpuServerPrice,e?.infra_cost.cpu_server_rub??600000,0,1e9),gpuPrice:bound(raw.gpuPrice,e?.infra_cost.gpu_unit_rub??900000,0,1e9),cloudBase:bound(raw.cloudBase,e?.infra_cost.cloud_base_monthly_rub??150000,0,1e9),cloudUnit:bound(raw.cloudUnit,e?.infra_cost.cloud_unit_rub??1,0,1e6),
 cpuPrefill:bound(raw.cpuPrefill,80,1,100000),cpuDecode:bound(raw.cpuDecode,8,.1,10000),cpuAsrRealtime:bound(raw.cpuAsrRealtime,.5,.01,1000),
 buildMonths:bound(raw.buildMonths,idea.guide?.pilotWeeks?.[0]?(idea.guide.pilotWeeks[0]+idea.guide.pilotWeeks[1])/2/4.35:e?.build_cost.months??1.5,.25,36),
 discountRate:bound(raw.discountRate,.15,0,1),errorEnabled:raw.errorEnabled===true,independentImpact:raw.independentImpact===true,
 baselineFP:bound(raw.baselineFP,0,0,1000),baselineFN:bound(raw.baselineFN,0,0,1000),modelFP:bound(raw.modelFP,0,0,1000),modelFN:bound(raw.modelFN,0,0,1000),
 costFP:bound(raw.costFP,0,0,1e9),costFN:bound(raw.costFN,0,0,1e9),caughtFP:bound(raw.caughtFP,0,0,1),caughtFN:bound(raw.caughtFN,0,0,1)
}}

export function monetaryEffectStatus({ settings, economics }) {
 if (!economics) return 'unassessed';
 if (!economics.valid) return 'invalid';
 const estimatesPayroll = settings.effectMode === 'cash' && settings.realizationRate > 0;
 const estimatesDirectImpact = settings.impactEnabled && !economics.overlapBlocked;
 if (estimatesPayroll || estimatesDirectImpact || settings.errorEnabled) return 'assessed';
 return 'unassessed';
}

const rampUpMonths=3;
function accruedBenefitMonths(activeMonths){
 const rampMonths=Math.min(activeMonths,rampUpMonths);
 return rampMonths**2/(2*rampUpMonths)+(activeMonths-rampMonths);
}
function projectCashflow(investment,monthlyBenefit,monthlyOpex,productionStartMonths,discountRate){
 const months=[],monthDiscount=(1+discountRate)**(1/12);
 let cumulative=-investment,discounted=-investment,benefit36=0,npv36=0,payback=null,discountedPayback=null;
 for(let month=1;month<=120;month++){
  const activeEnd=Math.max(0,month-productionStartMonths);
  const activeStart=Math.max(0,month-1-productionStartMonths);
  const activeShare=Math.min(1,activeEnd);
  const benefit=monthlyBenefit*(accruedBenefitMonths(activeEnd)-accruedBenefitMonths(activeStart));
  const opex=monthlyOpex*activeShare,net=benefit-opex;
  cumulative+=net;discounted+=net/monthDiscount**month;
  if(payback===null&&cumulative>=0)payback=month;
  if(discountedPayback===null&&discounted>=0)discountedPayback=month;
  if(month<=36){benefit36+=benefit;months.push({month,benefit,opex,net,cumulative});}
  if(month===36)npv36=discounted;
 }
 const operationMonths36=Math.max(0,36-productionStartMonths);
 return {months,benefit36,npv36,payback,discountedPayback,operationMonths36,tco36:investment+monthlyOpex*operationMonths36};
}

export function businessEconomics(idea,salaries,s,staffing,resources,{laborMonthly=s.monthly,technicalPerLaborUnit=1}={}){
 if(!idea.economics)return null;
 const e=idea.economics,role=salaries.roles.find(r=>r.id===e.people_fot.salary_role_id);if(!role)throw Error('Missing process salary');
 const hours=e.people_fot.productive_hours_month,processGross=s.processSalaryGross||grossSalary(role,salaries)*s.salaryFactor;
 const eligible=laborMonthly*s.eligibleShare,covered=Math.min(eligible,s.employees*hours*60/s.beforeMinutes);
 const riskVolume=covered*s.adoption,releasedHours=riskVolume>0?riskVolume*(s.beforeMinutes-s.afterMinutes)/60:0,releasedFte=releasedHours/hours;
 const capacityValue=releasedFte*processGross*s.employerFactor,realizedPeople=s.effectMode==='cash'?capacityValue*s.realizationRate:0;
 const errorsValid=s.baselineFP+s.baselineFN<=1000&&s.modelFP+s.modelFN<=1000;
 const baselineErrorLoss=riskVolume*(s.baselineFP*s.costFP+s.baselineFN*s.costFN)/1000;
 const modelErrorLoss=riskVolume*(s.modelFP*(1-s.caughtFP)*s.costFP+s.modelFN*(1-s.caughtFN)*s.costFN)/1000;
 const riskBenefit=s.errorEnabled&&errorsValid?baselineErrorLoss-modelErrorLoss:0;
 const overlapBlocked=s.errorEnabled&&s.impactEnabled&&!s.independentImpact;
 const direct=s.impactEnabled&&!overlapBlocked?s.baselineLoss*s.lossReduction*s.impactAttribution:0,monthlyBenefit=realizedPeople+direct+riskBenefit;
 const {pilot,transition,operations}=staffing;
 const buildGross=pilot.gross,buildCost=pilot.budget,transitionGross=transition.gross,transitionCost=transition.budget;
 const productionStartMonths=pilot.months+transition.months;
 const production=resources.recommended;
 const servers=Math.max(1,Math.ceil(production.cpu/32),Math.ceil(production.ram/128),production.gpuHosts);
 const infraCapex=s.environment==='cloud'?0:servers*s.cpuServerPrice+production.gpu*s.gpuPrice;
 const infraMonthly=s.environment==='cloud'?s.cloudBase+s.monthly*s.cloudUnit:servers*e.infra_cost.monthly_operations_per_server_rub;
 const supportGross=operations.monthlyGross,supportMonthly=operations.monthlyEmployer;
 const licenses=e.run_cost.licenses_monthly_rub,opex=infraMonthly+supportMonthly+licenses;
 const investment=buildCost+transitionCost+infraCapex;
 const base=projectCashflow(investment,monthlyBenefit,opex,productionStartMonths,s.discountRate);
 const {months,benefit36,tco36,operationMonths36}=base;
 const valid=!s.errorEnabled||errorsValid;
 const roi36=valid&&tco36>0?(benefit36-tco36)/tco36:null;
 const scenarios=[['cautious','Осторожный',1.25,.7,1],['base','Базовый',1,1,0],['favorable','Благоприятный',.9,1.15,0]].map(([id,name,costFactor,benefitFactor,delay])=>{
  const result=id==='base'?base:projectCashflow(investment*costFactor,monthlyBenefit*(monthlyBenefit<0?costFactor:benefitFactor),opex*costFactor,productionStartMonths+delay,s.discountRate);
  return{id,name,costFactor,benefitFactor,delay,tco36:result.tco36,roi36:valid&&result.tco36>0?(result.benefit36-result.tco36)/result.tco36:null,npv36:valid?result.npv36:null,payback:valid?result.payback:null,discountedPayback:valid?result.discountedPayback:null};
 });
 // The break-even volume uses the same units as infrastructure and cloud pricing.
 const cashPerUnit=s.effectMode==='cash'?s.eligibleShare*(s.beforeMinutes-s.afterMinutes)/60/hours*s.adoption*processGross*s.employerFactor*s.realizationRate/technicalPerLaborUnit:0;
 const variablePerUnit=s.environment==='cloud'?s.cloudUnit:0;
 const uncoveredFixedCost=opex-s.monthly*variablePerUnit-direct,contribution=cashPerUnit-variablePerUnit;
 const candidate=uncoveredFixedCost<=0?0:contribution>0?Math.ceil(uncoveredFixedCost/contribution):null;
 const staffedVolume=s.eligibleShare>0?s.employees*hours*60/s.beforeMinutes/s.eligibleShare*technicalPerLaborUnit:0;
 const coversOpex=candidate!==null&&(candidate<=staffedVolume||cashPerUnit*staffedVolume>=uncoveredFixedCost+candidate*variablePerUnit);
 const breakEvenVolume=coversOpex?candidate:null;
 return{processRole:role.name,processGross,eligible,covered,releasedHours,releasedFte,capacityValue,realizedPeople,direct,monthlyBenefit,annualCapacityValue:capacityValue*12,annualBenefit:monthlyBenefit*12,annualNet:(monthlyBenefit-opex)*12,buildGross,buildCost,transitionGross,transitionCost,infraCapex,infraMonthly,servers,supportGross,supportMonthly,licenses,opex,investment,productionStartMonths,operationMonths36,tco36,benefit36,roi36,paybackMonths:valid?base.payback:null,breakEvenVolume:s.errorEnabled?null:breakEvenVolume,months,
  valid,errorsValid,riskVolume,baselineErrorLoss,modelErrorLoss,riskBenefit,overlapBlocked,scenarios,npv36:scenarios[1].npv36,discountedPaybackMonths:scenarios[1].discountedPayback,
  formulas:{fte:'min(поток × доля ручного этапа, ёмкость сотрудников) × (AS-IS − TO-BE) / 60 / часов на FTE × внедрение',tco:'Пилот + промышленный переход + CapEx + месяцы эксплуатации из 36 × (инфраструктура + сопровождение + лицензии)',roi:'(денежный эффект за 36 месяцев − TCO36) / TCO36',cash:'Стоимость высвобождённого времени × подтверждаемая доля экономии + отдельно атрибутированный прямой эффект'},
  note:'Бюджет пилота, переход и закупка отнесены к старту. Расходы сопровождения начисляются с промышленного запуска. Эффект растёт линейно в первые три месяца работы. NPV дисконтирует денежные потоки помесячно, а TCO и ROI считаются в номинальных рублях. Бюджет работодателя использует сценарный коэффициент. Проверка каждой операции учитывается во времени TO-BE. Команда эксплуатации включает отдельно контрольную выборку и приёмку изменений.'};
}
