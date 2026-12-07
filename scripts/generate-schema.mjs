import{writeFile}from'node:fs/promises';
const text={type:'string',minLength:1};const num={type:'number',minimum:0};const ratio={type:'number',minimum:0,maximum:1};const list=(items,minItems=1)=>({type:'array',minItems,items});
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const ref=name=>({$ref:'#/$defs/'+name});
const schema={
 $schema:'https://json-schema.org/draft/2020-12/schema',$id:'https://bankml.ru/data/ideas.schema.json',title:'BankML: банковские Business Case и ADR',type:'array',minItems:100,
 items:{type:'object',required:['id','title','category','problem','solution','workload','attribution','economics','discovery_nogo','architecture_ru','compliance_bank_ru','action_plan_6w','adr'],properties:{id:{type:'string',pattern:'^[a-z0-9-]+$'},title:text,implementation:ref('implementation'),attribution:ref('attribution'),economics:ref('economics'),discovery_nogo:ref('discovery'),architecture_ru:ref('architecture'),compliance_bank_ru:ref('compliance'),action_plan_6w:list(ref('week'),6),adr:ref('adr')}},
 $defs:{
  implementation:obj({
   bank:text,status:{enum:['production','pilot']},sourceTitle:text,sourcePublisher:text,
   sourceUrl:{type:'string',pattern:'^https://'},evidence:text,checkedAt:text,publishedAt:{type:['string','null']},
   historical:{type:'boolean'},sourceOriginalUrl:{type:'string',pattern:'^https://'},videoUrl:{type:'string',pattern:'^https://'},
   conference:obj({name:text,year:{type:'integer',minimum:1900},url:{type:'string',pattern:'^https://'}},['name','year'])
  },['bank','status','sourceTitle','sourcePublisher','sourceUrl','evidence','checkedAt']),
  attribution:obj({disclaimer:text,public_source:obj({title:text,url:{type:['string','null']},kind:{enum:['bank-publication','industry-pattern']},year:{type:['integer','null']}}),maturity:obj({as_is:{enum:['L0','L1','L2','L3','L4','L5']},to_be:{enum:['L0','L1','L2','L3','L4','L5']},basis:text})}),
  economics:obj({basis:text,people_fot:obj({default_employees:{type:'integer',minimum:1},salary_role_id:text,baseline_minutes:{type:'number',exclusiveMinimum:0},assisted_minutes:num,adoption:ratio,eligible_share:ratio,productive_hours_month:{type:'number',exclusiveMinimum:0},realization_rate:ratio}),time_sla:obj({metric:text,before_minutes:num,after_minutes:num,basis:text}),money_impact:obj({driver:text,monthly_baseline_rub:num,reduction_rate:ratio,attribution_rate:ratio,default_enabled:{type:'boolean'},basis:text}),build_cost:obj({months:{type:'number',exclusiveMinimum:0},team_mode:{enum:['min','recommended']},employer_factor:{type:'number',minimum:1,maximum:2.5},basis:text}),infra_cost:obj({cpu_server_rub:num,gpu_unit_rub:num,monthly_operations_per_server_rub:num,cloud_base_monthly_rub:num,cloud_unit_rub:num,basis:text}),run_cost:obj({roles:list(obj({role_id:text,fte:num})),licenses_monthly_rub:num,basis:text}),payback_months:{type:['number','null'],minimum:0}}),
  discovery:obj({why_ai_needed:text,baseline_alternative:text,minimum_monthly:{type:'integer',minimum:0},stop_factors:list(obj({code:text,condition:text,reason:text}),3),decision_rule:text}),
  preset:obj({id:{enum:['minimal','standard','enterprise']},name:text,cpu:{type:'integer',minimum:1},ram_gb:{type:'integer',minimum:1},gpu_min:{type:'integer',minimum:0},gpu_max:{type:'integer',minimum:0},gpu_description:text,models:text,engine:text,suitable_for:text,limitations:text}),
  architecture:obj({boundary:text,pattern:text,integrations:list(obj({layer:text,examples:list(text),direction:text,controls:text})),hardware_presets:list(ref('preset'),3),sizing_note:text}),
  compliance:obj({perimeter:text,personal_data:text,bank_secrecy:text,aml_applicability:text,pii_controls:list(text),rbac:text,autonomy:text,evidence:text,prompt_injection:text,evals:list(obj({metric:text,target:{type:['number','string']},method:text})),legal_review:text,references:list(obj({title:text,url:{type:'string',pattern:'^https://'},checked_at:{const:'2026-12-06'}}))}),
  week:obj({week:{type:'integer',minimum:1,maximum:6},title:text,owners:list(text),deliverables:list(text),gate:text}),
  adr:obj({status:{const:'proposed'},context:text,decision:text,alternatives:list(text,2),consequences:list(text,2),rollback:text,open_questions:list(text,2)})
 }
};
schema.items.properties.action_plan_6w.maxItems=6;schema.$defs.architecture.properties.hardware_presets.maxItems=3;
await writeFile('data/ideas.schema.json',JSON.stringify(schema,null,2)+'\n');
console.log('Шаг 1: схема Business Case + ADR записана.');
