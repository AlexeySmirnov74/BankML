import{safe}from'./demo.js';import{searchCatalog,hasPublishedMeasurement}from'./search.js';
import{directoryPath,directoryPageBounds}from'./catalog-pagination.js';
import{projectThumbnail}from'./project-thumbnails.js';
import{hasVideoSource}from'./source-video.js';
import{bankPagePath,casesByBank,bankSlug}from'./bank-directory.js';
const back='<a class="back-link" href="/" data-page="home">На главную справочника</a>';
const bankBack='<a class="back-link" href="/banks/" data-page="banks">Все банки и кейсы</a>';
const ideasLink='<a href="/ideas/" data-page="ideas">Проектные идеи</a>';
const publicationDate=new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'UTC'});
export const pageTitles={home:'BankML — практический справочник для банков',scenarios:'Сценарии ИИ для банков',ideas:'Проектные идеи для банков',banks:'Российские банки и опубликованные кейсы',glossary:'Термины простыми словами',hardware:'Подбор проектов по имеющимся ресурсам',models:'Модели на вашем оборудовании',start:'С чего начать ИИ-проект',method:'Как устроены оценки',changes:'Что изменилось'};

const pluralRules=new Intl.PluralRules('ru');
export function quantityForm(count,one,few,many){
 return {one,few,many}[pluralRules.select(count)]??many;
}

export function bankQuantityForm(count){
 return quantityForm(count,'банк или банковский бренд','банка и банковских бренда','банков и банковских брендов');
}

export function catalogStats(ideas){
 const cases=ideas.filter(i=>i.implementation);
 const banks=[...new Set(cases.map(i=>i.implementation.bank).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
 return {caseCount:cases.length,conferenceCount:cases.filter(i=>i.implementation.conference).length,
  videoCount:cases.filter(i=>hasVideoSource(i.implementation)).length,ideaCount:ideas.length-cases.length,banks};
}

function bankFilterPath(bank,task){
 return `/scenarios/?type=production&amp;bank=${encodeURIComponent(bank)}${task?`&amp;task=${encodeURIComponent(task)}`:''}`;
}

export function bankCasesLink(bank,label=`Кейсы · ${bank}`){
 const path=bankPagePath(bank);
 return path
  ? `<a class="bank-cases-link" href="${path}" data-bank-page="${bankSlug(bank)}">${safe(label)}</a>`
  : `<a class="bank-cases-link" href="${bankFilterPath(bank)}" data-page="scenarios">${safe(label)}</a>`;
}

export function siteFooter({interactive=true}={}){
 return `<footer class="site-footer">
   <div class="footer-brand"><a href="/" data-page="home">Bank<span>ML</span></a><p>Практический справочник для банков</p></div>
   <nav aria-label="Разделы справочника">
     <ul><li><a href="/" data-page="home">Справочник</a></li><li><a href="/scenarios/" data-page="scenarios">Все сценарии</a></li><li><a href="/banks/" data-page="banks">Банки и кейсы</a></li><li>${ideasLink}</li><li><a href="/models/" data-page="models">Справочник моделей</a></li></ul>
     <ul><li><a href="/hardware/" data-page="hardware">Мои ресурсы</a></li><li><a href="/glossary/" data-page="glossary">Термины</a></li><li><a href="/start/" data-page="start">С чего начать</a></li>${interactive?'<li><button type="button" data-view="compare">Сравнить проекты</button></li><li><a href="/?view=portfolio" data-view="portfolio">Портфель</a></li>':''}</ul>
     <ul><li><a href="/method/" data-page="method">Как устроены оценки</a></li><li><a href="/method/#use-materials" data-page="method">Использование материалов</a></li><li><a href="/changes/" data-page="changes">Что изменилось</a></li><li><a href="mailto:mail@bankml.ru">Сообщить о неточности</a></li></ul>
   </nav>
 </footer>`;
}
const option=(v,text,selected)=>`<option value="${safe(v)}" ${v===selected?'selected':''}>${safe(text)}</option>`;
function directoryNavigation(state,page,pages){
 if(pages<2)return '';
 const link=(number,label,relation)=>`<a class="button secondary" href="${safe(directoryPath(state,number))}" data-page="scenarios" data-directory-page rel="${relation}">${label}</a>`;
 return `<nav class="directory-pagination" aria-label="Страницы каталога">
  ${page>1?link(page-1,'Назад','prev'):''}
  <span>Страница ${page} из ${pages}</span>
  ${page<pages?link(page+1,'Дальше','next'):''}
 </nav>`;
}
export function directoryView(ideas,state={},index=[]){
 const rows=searchCatalog(ideas,state.search||'',state,index);
 const {banks,ideaCount,caseCount}=catalogStats(ideas);
 const {bank,search,type='all',status='all',measure='all'}=state;
 const heading={
  all:'Сценарии ИИ для банков',production:'Опубликованные банковские кейсы',
  conference:'Кейсы из материалов конференций и форумов',video:'Кейсы с видеодокладами',idea:'Проектные идеи'
 };
 if(type==='production'&&!search?.trim())rows.sort((a,b)=>(b.idea.implementation?.checkedAt||'').localeCompare(a.idea.implementation?.checkedAt||''));
 if(type==='conference'&&!search?.trim())rows.sort((a,b)=>b.idea.implementation.conference.year-a.idea.implementation.conference.year);
 const {page,pages,start,end}=directoryPageBounds(rows.length,state.directoryPage);
 return `<div class="directory-view">
  ${back}<h1 id="directory-heading" tabindex="-1">${heading[type]||heading.all}</h1>
  <p class="idea-summary">${bank&&bank!=='all'?safe(bank)+'. ':''}${ideas.length} ${quantityForm(ideas.length,'материал','материала','материалов')}, в том числе ${ideaCount} ${quantityForm(ideaCount,'проектная идея','проектные идеи','проектных идей')} и ${caseCount} ${quantityForm(caseCount,'опубликованный кейс','опубликованных кейса','опубликованных кейсов')}. Внутри — данные, роль ИИ, ресурсы, стоимость и условия запуска.</p>
  <div class="directory-controls">
   <label class="directory-query">Задача, данные или термин<input type="search" id="directory-search" value="${safe(search||'')}" placeholder="Транскрибация, кредитные документы, RAG…"></label>
   <label>Тип<select id="directory-type" data-filter="type">
    ${option('all','Все сценарии',type)}
    ${option('production','Опубликованные кейсы',type)}
    ${option('conference','Конференции и форумы',type)}
    ${option('video','Видеодоклады',type)}
    ${option('idea','Проектные идеи',type)}
   </select></label>
   <label>Банк<select id="directory-bank" data-filter="bank">${option('all','Все банки',bank||'all')}${banks.map(b=>option(b,b,bank)).join('')}</select></label>
   <label>Статус кейса<select id="directory-status" data-filter="status">
    ${option('all','Любой статус',status)}
    ${option('production','Внедрено',status)}
    ${option('pilot','Проведён пилот',status)}
   </select></label>
   <label>Результаты<select id="directory-measure" data-filter="measure">
    ${option('all','Все материалы',measure)}
    ${option('published','Опубликован замер',measure)}
   </select></label>
  </div>
  <div class="catalog-toolbar">
   <p id="directory-count" aria-live="polite">Найдено ${rows.length} из ${ideas.length}.${pages>1?` Показано ${start+1}–${end}.`:''}</p>
   <a href="/scenarios/?pick=1" data-page="scenarios">Помочь с выбором</a>
   ${ideasLink}
   <button class="button secondary" data-reset-filters>Сбросить фильтры</button>
  </div>
  <div class="scenario-list">${rows.slice(start,end).map(({idea:i,match})=>directoryRow(i,match)).join('')||'<p class="empty-state">Ничего не найдено. Измените запрос или уберите фильтр.</p>'}</div>
  ${directoryNavigation(state,page,pages)}
  <div class="next-step"><h2>Следующий шаг</h2><p>Откройте сценарий и начните с исходных данных. Если ограничение — оборудование, используйте подбор по ресурсам.</p><a href="/hardware/" data-page="hardware">Подобрать по моим ресурсам</a></div>
 </div>`;
}
export function ideasView(ideas){
 const entries=ideas.filter(idea=>!idea.implementation);
 const count=entries.length;
 return `<div class="directory-view ideas-view">
  <a class="back-link" href="/scenarios/" data-page="scenarios">Все сценарии</a>
  <h1>Проектные идеи</h1>
  <p class="idea-summary">${count} ${quantityForm(count,'идея','идеи','идей')} BankML для проектирования. В карточках указаны структура данных, условия проверки и ориентиры бюджета.</p>
  <div class="catalog-toolbar"><a href="/scenarios/?type=production" data-page="scenarios">Посмотреть опубликованные банковские кейсы</a></div>
  <div class="scenario-list">${entries.map(idea=>directoryRow(idea,null,{ideaDirectory:true})).join('')}</div>
 </div>`;
}
function directoryRow(i,match,{bankProfile=false,ideaDirectory=false}={}){
 const publication=i.implementation;
 const conference=publication?.conference;
 return `<article class="scenario-row">
  <div class="scenario-row-content">${projectThumbnail(i)}<div>
   <span class="eyebrow">${safe(i.guide?.task||i.category)}</span>
   <h2><a href="/projects/${i.id}/" data-project="${i.id}">${safe(i.title)}</a></h2>
   <p>${safe(i.summary)}</p>
   ${match?`<a class="search-match" href="/projects/${i.id}/?tab=${match.tab}" data-project="${i.id}" data-open-tab="${match.tab}"><b>Найдено: ${safe(match.label)}</b><span>${safe(match.text)}</span></a>`:''}
   <div class="case-tags">${(i.guide?.technologies||[]).map(t=>`<span>${safe(t)}</span>`).join('')}</div>
  </div></div>
  <div class="scenario-row-meta">
   ${bankProfile||ideaDirectory?'':publication?.bank?bankCasesLink(publication.bank):'<span>Проектная идея</span>'}
   ${publication?.status==='pilot'?'<span>Проведённый пилот</span>':publication?.status==='production'?'<span>Внедрено</span>':''}
   ${hasPublishedMeasurement(i)?'<span class="directory-measure">Есть опубликованный замер</span>':''}
   ${bankProfile?publicationDetails(publication):`<span>${i.guide?.pilotWeeks?.join('–')||'4–12'} нед. MVP</span>`}
   ${publication?.sourceUrl?`<a class="publication-link" href="${safe(publication.sourceUrl)}" target="_blank" rel="noopener noreferrer"${bankProfile?` aria-label="Первоисточник «${safe(publication.sourceTitle||i.title)}»"`:''}>${bankProfile?'Первоисточник':conference?`${safe(conference.name)} · ${conference.year}`:'Публикация'}</a>`:''}
   <a href="/projects/${i.id}/" data-project="${i.id}">Открыть разбор проекта</a>
  </div>
 </article>`;
}
function publicationDetails({publishedAt,conference}={}){
 const date=publishedAt
  ? `<span>Опубликовано <time datetime="${safe(publishedAt)}">${publicationDate.format(new Date(publishedAt+'T00:00:00Z'))}</time></span>`
  : '';
 const conferenceDate=conference?.year
  ? `<span>${safe(conference.name)} · ${safe(conference.year)}</span>`
  : '';
 return date+conferenceDate||'<span>Дата источника не указана</span>';
}

export function bankView(ideas,bank){
 const cases=casesByBank(ideas,bank);
 const tasks=[...new Set(cases.map(i=>i.guide?.task).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
 return `<div class="directory-view bank-profile">
  ${bankBack}<h1>${safe(bank)}</h1>
  <p class="idea-summary">${cases.length} ${quantityForm(cases.length,'опубликованный кейс','опубликованных кейса','опубликованных кейсов')}. Статусы приведены на момент публикации. В разборах проектов есть состав полей, этапы обработки и плановые оценки BankML.</p>
  ${tasks.length?`<nav class="bank-task-links" aria-label="Кейсы по задачам">${tasks.map(task=>`<a href="${bankFilterPath(bank,task)}" data-page="scenarios">${safe(task)}</a>`).join('')}</nav>`:''}
  <div class="catalog-toolbar"><a href="${bankFilterPath(bank)}" data-page="scenarios">Искать и фильтровать кейсы банка</a></div>
  <div class="scenario-list">${cases.map(idea=>directoryRow(idea,null,{bankProfile:true})).join('')}</div>
 </div>`;
}

export function banksView(ideas){const {banks,caseCount,videoCount}=catalogStats(ideas);
 const video=`<a href="/scenarios/?type=video" data-page="scenarios">${videoCount} ${quantityForm(videoCount,'кейс с видеодокладом','кейса с видеодокладами','кейсов с видеодокладами')}</a>`;
 return `<div class="banks-view">${back}<span class="eyebrow">ПЕРВИЧНЫЕ ПУБЛИКАЦИИ</span><h1>Российские банки и их кейсы</h1><p class="idea-summary">${banks.length} ${bankQuantityForm(banks.length)}, ${caseCount} ${quantityForm(caseCount,'кейс','кейса','кейсов')}. Названия и статус внедрений относятся к моменту публикации. Структура данных, архитектура и бюджет в карточках описывают вариант запуска похожего проекта.</p>${videoCount?`<p>${video}</p>`:''}<div class="bank-directory">${banks.map(bank=>{const cases=casesByBank(ideas,bank);return `<article class="content-card bank-directory-card"><span class="bank-case-count">${cases.length}</span><h2>${safe(bank)}</h2><p>${[...new Set(cases.map(i=>i.guide?.task||i.category))].map(safe).join(' · ')}</p><ul>${cases.slice(0,3).map(i=>`<li><a href="/projects/${i.id}/" data-project="${i.id}">${safe(i.title.replace(bank+': ',''))}</a></li>`).join('')}</ul>${bankCasesLink(bank,`Все кейсы банка · ${cases.length}`)}</article>`;}).join('')}</div><div class="next-step"><h2>Посмотреть все опубликованные кейсы</h2><a href="/scenarios/?type=production" data-page="scenarios">Открыть список кейсов с источниками</a></div></div>`;
}
const pilotRoutes=[
 ['ru-alfa-operator-ai-coaching','Наставник для операторов'],
 ['ru-vtb-mobile-identity-ocr','Распознавание документов'],
 ['client-knowledge-assistant','Ответы клиентам по тарифам']
];

export function startView(project){
 const id=project?.id||'employee-knowledge';
 const projectPath=`/projects/${encodeURIComponent(id)}/`;
 const projectLink=(label,tab)=>`<a href="${projectPath}${tab?`?tab=${tab}`:''}" data-project="${safe(id)}"${tab?` data-open-tab="${tab}"`:''}>${label}</a>`;
 const resources=project?projectLink('Открыть ресурсы проекта','resources'):'<a href="/hardware/" data-page="hardware">Перейти к подбору ресурсов</a>';
 const steps=[
  ['Сформулируйте результат','Определите, что получит сотрудник или система и какой показатель должен измениться.',project?projectLink('Открыть обзор проекта'):'<a href="/scenarios/" data-page="scenarios">Посмотреть все сценарии</a>'],
  ['Разберите данные','Запросите у владельца процесса согласованный срез и проверьте, хватает ли полей для независимой проверки результата.',projectLink('Открыть структуру данных','data')],
  ['Проверьте ресурсы','Сопоставьте имеющиеся CPU, GPU и память с нагрузкой проекта. Запланируйте замер скорости на своём потоке.',resources],
  ['Посчитайте бюджет','Отдельно оцените затраты на первый пилот и промышленные расходы. Для расчёта эффекта нужны вводные по своему процессу.',projectLink(project?'Открыть бюджет проекта':'Посмотреть пример бюджета','economics')],
  ['Согласуйте проверку и условия остановки','Договоритесь, кто примет результат, по каким данным и критериям. Уточните, как вернуться к текущему процессу.',projectLink('Посмотреть план запуска','requirements')]
 ];
 return `<div class="start-view reading-page">${back}<h1>С чего начать ИИ-проект</h1>
 ${project?`<section class="content-card start-selection"><h2>${safe(project.title)}</h2><a href="/scenarios/?pick=1" data-page="scenarios">Выбрать другой проект</a></section>`:`<div class="start-choices"><article class="content-card"><h2>Есть задача или данные</h2><p>Подберите сценарий с похожими данными и результатом. Чтобы пройти его от данных до решения о пилоте, откройте «Маршрут пилота» в карточке.</p><a href="/scenarios/?pick=1" data-page="scenarios">Подобрать сценарий</a></article><article class="content-card"><h2>Есть оборудование</h2><p>Посмотрите, какие проекты подходят для прототипа, пилота или эксплуатации на ваших ресурсах.</p><a href="/hardware/" data-page="hardware">Подобрать по моим ресурсам</a></article></div><nav class="start-examples" aria-label="Примеры маршрутов пилота"><strong>Пройти маршрут на примере</strong>${pilotRoutes.map(([slug,label])=>`<a href="/start/?project=${slug}" data-page="start">${label}</a>`).join('')}</nav>`}
 <ol class="start-route">${steps.map(([title,description,link],index)=>`<li><span class="guide-number" aria-hidden="true">0${index+1}</span><div><h2>${title}</h2><p>${description}</p>${link}</div></li>`).join('')}</ol>
 <div class="next-step"><h2>Сохраните основу для обсуждения</h2><p>В меню «Сохранить материалы» есть краткая записка, основа требований и расчёт бюджета. Их можно использовать на встрече с владельцем процесса.</p>${projectLink(project?'Вернуться к проекту':'Открыть полный пример проекта')}<a href="/glossary/" data-page="glossary">Разобраться с терминами</a></div></div>`;
}
