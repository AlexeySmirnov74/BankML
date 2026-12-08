import{normalizeSettings}from'./model.js';
import{quickEconomicsProjectId}from'./economics.js';
const MAX=24000;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
export function migrateLegacyProjectSettings(projectId,settings){
 if(projectId===quickEconomicsProjectId&&object(settings)&&!Object.hasOwn(settings,'messagesPerInquiry')){
  // The original calculator used one message as the unit for both volume and time.
  return {...settings,messagesPerInquiry:1};
 }
 return settings;
}
export function scenarioFor(idea,settings,readiness){
 const scenario={type:'BankML-scenario',version:1,id:idea.id,settings:normalizeSettings(settings,idea)};
 if(readiness)scenario.readiness=readiness.slice(0,6).map(v=>['yes','no','unknown'].includes(v)?v:'unknown');
 return scenario;
}
export function validateScenario(value,idea){
 if(!object(value)||!['BankML-scenario','SpecAI-scenario'].includes(value.type)||value.version!==1)throw Error('Неизвестный формат или версия сценария. Нужен экспорт BankML версии 1.');
 if(value.id!==idea.id||!object(value.settings))throw Error('Идентификатор проекта или параметры сценария не совпадают.');
 const defaults=normalizeSettings({},idea),raw={};
 for(const [key,v]of Object.entries(value.settings)){
  if(!Object.hasOwn(defaults,key))throw Error('Неизвестный параметр: '+key);
  if(typeof defaults[key]==='number'&&(typeof v!=='number'||!Number.isFinite(v)))throw Error('Некорректное число: '+key);
  if(typeof defaults[key]==='boolean'&&typeof v!=='boolean')throw Error('Некорректный переключатель: '+key);
  if(typeof defaults[key]==='string'&&typeof v!=='string')throw Error('Некорректное значение: '+key);
  raw[key]=v;
 }
 if(idea.id===quickEconomicsProjectId&&raw.effectMode==='cash'&&!Object.hasOwn(raw,'quickCashBasis'))raw.effectMode='capacity';
 const migrated=migrateLegacyProjectSettings(idea.id,raw);
 const normalized=normalizeSettings(migrated,idea);for(const key of Object.keys(migrated))if(normalized[key]!==migrated[key])throw Error('Параметр за допустимым диапазоном: '+key);
 if(value.readiness!==undefined&&(!Array.isArray(value.readiness)||value.readiness.length>6||value.readiness.some(v=>!['yes','no','unknown'].includes(v))))throw Error('Некорректный чек-лист готовности.');
 return scenarioFor(idea,normalized,value.readiness);
}
export function encodeScenario(s){const bytes=new TextEncoder().encode(JSON.stringify(s));let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
export function parseScenario(text){if(typeof text!=='string'||text.length>MAX)throw Error('Сценарий слишком большой.');let value;try{value=JSON.parse(text)}catch{throw Error('Файл не содержит корректный JSON.')}if(!object(value)||typeof value.id!=='string'||!/^[a-z0-9-]+$/.test(value.id))throw Error('Некорректный проект в сценарии.');return value;}
export function decodeScenario(fragment){if(fragment.length>MAX||!/^[A-Za-z0-9_-]+$/.test(fragment))throw Error('Некорректная ссылка сценария.');try{return parseScenario(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(fragment.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))))}catch(e){throw Error('Не удалось прочитать сценарий: '+e.message);}}
