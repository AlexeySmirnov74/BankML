import { analogApproaches } from './bank-case-approaches.mjs';
// Editorial planning profiles, not measurements of the banks in the publications.
const profiles={
 'Поиск и ответы':{task:'Найти знания',data:['Документы','Вопросы'],tech:['Поиск','RAG'],weeks:[4,8],blocker:'Нет актуального корпуса с владельцами, версиями и правами доступа.'},
 'Документы и проверки':{task:'Разобрать документы',data:['Документы','Таблицы'],tech:['Извлечение','Правила'],weeks:[6,10],blocker:'Не согласованы обязательные поля, эталонные ответы и маршрут нечитаемого документа.'},
 'Речь и диалоги':{task:'Понять обращения',data:['Аудио','Диалоги'],tech:['ASR','Классификация'],weeks:[6,10],blocker:'Нет разрешённых записей, разметки речи и времени ручной проверки.'},
 'Процесс и агент':{task:'Провести операцию',data:['Заявки','События'],tech:['Workflow','API'],weeks:[6,12],blocker:'Не определены разрешённые действия, подтверждения и идемпотентность интеграций.'},
 'ML-классификация':{task:'Поддержать решение',data:['История операций','Разметка'],tech:['Классический ML'],weeks:[8,14],blocker:'Нет зрелых целевых меток, временного теста и стоимости ложных решений.'},
 'ML-модель':{task:'Поддержать решение',data:['История операций','Признаки'],tech:['Классический ML'],weeks:[8,14],blocker:'Нельзя воспроизвести признаки на момент решения и проверить отсутствие утечки цели.'},
 'ML-ранжирование':{task:'Поддержать решение',data:['История действий','Признаки'],tech:['Ранжирование'],weeks:[8,14],blocker:'Нет независимых оценок релевантности и проверки смещения исторического отбора.'},
 'ML-регрессия':{task:'Поддержать решение',data:['История операций','Числовая цель'],tech:['Регрессия'],weeks:[8,14],blocker:'Не согласованы горизонт цели, задержка меток и допустимая ошибка по сегментам.'},
 'Прогноз и аналитика':{task:'Спланировать работу',data:['Временные ряды','Справочники'],tech:['Прогноз','SQL'],weeks:[10,16],blocker:'Недостаточно истории для сезонности и независимого backtest на нужном горизонте.'},
 'Сравнительная аналитика':{task:'Спланировать работу',data:['Таблицы','Справочники'],tech:['SQL','Правила'],weeks:[2,4],blocker:'Не согласованы единицы, периоды и правила сравнения показателей.'},
 'Прикладная оценка':{task:'Поддержать решение',data:['История действий','Признаки'],tech:['Прикладной ML'],weeks:[8,14],blocker:'Нужны воспроизводимые входы, независимые эталоны и стоимость ошибок.'},
 'Управление моделями':{task:'Провести операцию',data:['Модели','Отчёты проверок'],tech:['MLOps'],weeks:[8,14],blocker:'Нет реестра версий, воспроизводимого эталона и испытанного отката.'}
};
export const taskNames=[...new Set(Object.values(profiles).map(p=>p.task))];
function aiRoleFor(i,contract,input,output){
 const analog=analogApproaches[contract.analogApproach],{automation,modelPlan}=contract.technical;
 if(analog)return{component:analog.component,status:'model',action:modelPlan.candidate||analog.candidate,input:input.title,
  output,deterministic:modelPlan.baseline||analog.baseline,human:automation,
  boundary:analog.sizingNote||'Подход к проектированию. Работу модели оценить на независимой выборке владельца процесса.',
  ...(analog.sizingNote?{sizingNote:analog.sizingNote}:{})};
 const llm=i.workload.llmShare>0,asr=i.workload.kind==='audio',ocr=i.workload.ocrShare>0;
 const family=contract.family;
 const component=asr?(llm?'ASR и языковая модель':'ASR и профильный классификатор'):llm?(family==='Поиск и ответы'?'Поиск и языковая модель':'Языковая модель'+(ocr?' и OCR':'')):family.startsWith('ML')?'Модель машинного обучения':family==='Прогноз и аналитика'?'Модель прогноза':ocr?'Распознавание документа':'Аналитический baseline';
 const context=component==='Аналитический baseline';
 return{component,status:context?'context':'model',action:context?'Сравнить показатели по одинаковым периодам, единицам и правилам отбора.':modelPlan.task,
 input:input.title,output,
 deterministic:i.discovery_nogo.baseline_alternative,
 human:automation,
 boundary:context?'Базовый способ сравнения. Для оценки отдельной модели нужны её спецификация и замеры.':'Модель и критерии приёмки согласовать с владельцем процесса до пилота.'};
}
export function guideFor(i,contract){
 const {family,analogApproach,artifacts,technical}=contract;
 const p=profiles[family];if(!p)throw Error('Unknown guide family: '+family);
 const analog=analogApproaches[analogApproach];
 const tech=[...(analog?.technologies||p.tech)];if(i.workload.llmShare>0&&!tech.includes('RAG')&&!tech.includes('LLM'))tech.push('LLM');if(i.workload.ocrShare>0&&!tech.includes('OCR'))tech.push('OCR');if(/graph|network|mule/.test(i.id))tech.push('Графы');
 const topics=[];if(/kyc|aml|mule|tax-account/.test(i.id))topics.push('Финмониторинг');if(i.workload.kind==='audio')topics.push('Голосовые данные');if(/credit|loan|underwriting|scoring/.test(i.id))topics.push('Кредитные решения');if(family==='Поиск и ответы')topics.push('Доступ к документам');if(/client|customer|payment|transaction|fraud|card/.test(i.id))topics.push('Данные клиентов');
 const input=artifacts.find(a=>a.id===technical.inputContract)||artifacts[0];
 const resultTitle=artifacts.find(a=>a.id===contract.result)?.title||contract.outcome;
 return{family,task:p.task,dataKinds:analogApproach==='vision'?['Изображения','Разметка']:analogApproach==='forecast'?['Временные ряды','Справочники']:p.data,technologies:tech,topics,aiRole:aiRoleFor(i,contract,input,resultTitle),pilotWeeks:/graph|network|mule/.test(i.id)?[10,16]:p.weeks,blocker:p.blocker,
  firstStep:`Назначить владельца процесса «${contract.title}». Уточнить доступ к данным «${input.title}» и сверить состав полей.`,
  inputTitle:input.title,resultTitle,
  rangeBasis:'Плановый диапазон для ограниченного MVP при готовых доступах. Закупки, согласования и промышленный выпуск оцениваются отдельно.',
  readiness:[`Разрешённый источник — ${input.title}`,'Независимый эталон и правила разметки','Владелец процесса и исполнитель проверки','Базовый способ сравнения и критерии оценки','Доступы, интеграции и разрешение ИБ','Ручной маршрут и критерии остановки']};
}
const plain=v=>typeof v==='string'?v:Array.isArray(v)?v.map(plain).join(' '):v&&typeof v==='object'?Object.values(v).map(plain).join(' '):String(v??'');
function searchableFields(idea,contract){
 const values=new Set(idea.inputs.flatMap(({name,detail})=>[name,detail]));
 for(const artifact of contract.artifacts){
  values.add(artifact.title);
  for(const {key,label,description} of artifact.columns){
   values.add(key);
   values.add(label);
   values.add(description);
  }
 }
 return [...values].join(' ');
}
export function searchEntry(i,contract,g){return{id:i.id,sections:[
 {label:'Название и задача',tab:'overview',weight:8,text:[i.title,i.summary,i.problem,g.task,g.family,...g.technologies,...g.topics].join(' ')},
 {label:'Поля и источники данных',tab:'data',weight:4,text:searchableFields(i,contract)},
 {label:'Этапы и результат',tab:'data',weight:3,text:[contract.context,contract.outcome,...contract.stages.map(s=>[s.title,s.actor,s.description,s.check,s.exception].join(' '))].join(' ')},
 {label:'Качество и риски',tab:'quality',weight:2,text:[plain(i.acceptance),plain(contract.technical.controls),plain(contract.technical.risks),g.blocker].join(' ')},
 {label:i.implementation?.conference?'Материалы мероприятия':'Первичная публикация',tab:'overview',weight:3,text:plain(i.implementation||{})},
 {label:'Команда и технологии',tab:'economics',weight:2,text:plain(i.departments)+' '+g.technologies.join(' ')+(i.workload.kind==='audio'?' ASR транскрибация транскрипция распознавание речи расшифровка аудио':'')}
 ]};}
