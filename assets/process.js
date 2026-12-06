const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const patterns=[
  [/обратн.*связ/i,'Контроль результата','Владелец процесса','Сигнал качества','chart'],
  [/^(?:загруз|получ|собрать).*(?:бюджет|контекст|истори|каталог|политик|регламент|признак)/i,'Загрузка контекста','DWH / банковские системы','Контекст процесса','database'],
  [/(?:записать|зафиксировать|сохранить).*(?:решени|результат|вывод|итог)/i,'Фиксация решения','Банковская система','Решение и история','output'],
  [/^(?:подключ|загруз|получ|принять|собрать|забрать|зафиксир)/i,'Получение данных','Источник / DWH','Входной пакет','database'],
  [/права|доступ|acl|роли|авторизац/i,'Проверка доступа','IAM / ИБ','Разрешённые данные','shield'],
  [/распоз|ocr|транскри|извлеч/i,'Извлечение данных','OCR / ASR','Структурированные данные','scan'],
  [/очист|нормализ|обезлич|подготов|соединить|сопоставить идентифик/i,'Подготовка данных','Data Engineering','Подготовленная выборка','layers'],
  [/индекс|фрагмент|вектор|поиск по|найти.*источник/i,'Поиск контекста','Поисковый сервис','Релевантный контекст','search'],
  [/эксперт|сотрудник.*провер|человек|утверд|согласов|решение.*специалист|контрол[её]р|андеррайтер|кредитный комитет/i,'Проверка специалиста','Бизнес-эксперт','Проверенное решение','human'],
  [/сопостав|сверить|сверк|сравни/i,'Сопоставление и сверка','AI / правила','Результат сопоставления','layers'],
  [/обратн.*связ|обновить|контрол.*качест|монитор|метрик|отслеж|измер|контроль дрейф/i,'Контроль результата','Владелец процесса','Сигнал качества','chart'],
  [/отправ|переда|опублик|сохранить.*результ|вернуть|показать|выдать|записать результат/i,'Передача результата','Банковская система','Результат в процессе','output'],
  [/классифиц|категор|маршрут|приорит|сегмент/i,'Выбор следующего шага','ML-сервис','Категория и приоритет','branch'],
  [/оцен|скоринг|прогноз|рассчитать|модель|сгенер|сформир|подготовить.*черновик|анализ/i,'Анализ и расчёт','AI / ML-сервис','Оценка или черновик','cpu'],
  [/подключ|загруз|получ|принять|собрать|забрать|зафиксир/i,'Получение данных','Источник / DWH','Входной пакет','database'],
];

export function processFor(idea){
  const stages=idea.architecture.map((description,index)=>{
    const text=description.replace(/^(?:Наш(?:\sпроектный)?\sориентир|Для\sаналогичного\sпроекта|Проектный\sориентир|Плановый\sподход):\s*/i,'').trim();
    const match=patterns.find(([regexp])=>regexp.test(text));
    const fallback=text.split(/[.!?]/)[0].split(/\s+/).slice(0,4).join(' ');
    const [,label,actor,output,kind]=match||[null,fallback||'Обработка данных','Сервис процесса',index===idea.architecture.length-1?'Готовый результат':'Промежуточный результат','layers'];
    return {id:`${idea.id}-stage-${index+1}`,label,actor,output,kind,description,human:kind==='human'};
  });
  return {id:idea.id,item:idea.inputs[0]?.name||'Входные данные',stages};
}

function glyph(kind){
 const shapes={database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',shield:'<path d="m12 2 9 4v7c-1 5-5 8-9 10-4-2-8-5-9-10V6zM7 12l3 3 7-7"/>',scan:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M6 12h12M9 8h6M9 16h6"/>',human:'<circle cx="10" cy="7" r="4"/><path d="M2 21v-3c0-6 15-6 15 0v3m0-12 3 3 4-6"/>',cpu:'<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4M9 9h6v6H9z"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 7 7M7 8h6M7 11h4"/>',output:'<rect x="2" y="3" width="20" height="16" rx="3"/><path d="M8 23h8m-4-4v4M6 8h12M6 12h7"/>',chart:'<path d="M3 3v18h19M7 16l4-6 4 3 6-9"/>',branch:'<path d="M12 2v7M4 15v7m16-7v7M4 15v-4h16v4"/><circle cx="12" cy="5" r="3"/>',layers:'<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>'};
 return `<svg viewBox="0 0 24 24" aria-hidden="true">${shapes[kind]||shapes.layers}</svg>`;
}

export function processView(idea,index=0,playing=false,speed=1){
 const flow=processFor(idea),step=Math.max(0,Math.min(index,flow.stages.length-1));
 const columns=3,rows=Math.ceil(flow.stages.length/columns),height=rows*210;
 const positions=flow.stages.map((_,i)=>{const row=Math.floor(i/columns),col=row%2===0?i%columns:columns-1-i%columns;return {row,col,x:(col+.5)*1000/columns,y:(row+.5)*210}});
 const paths=positions.slice(1).map((point,i)=>{const prev=positions[i];return `M${prev.x} ${prev.y}L${point.x} ${point.y}`});
 const stage=flow.stages[step];
 return `<section class="process-visualization" aria-label="Анимация процесса: ${escape(idea.title)}" style="--stage-duration:${3/speed}s"><div class="process-heading"><div><span class="eyebrow">ПРОЦЕСС В ДЕЙСТВИИ</span><h2>Как проходит одна задача</h2></div><span class="process-progress">Этап ${step+1} из ${flow.stages.length}</span></div><p class="process-caption">Вход: ${escape(flow.item)}. Маршрут из ${flow.stages.length} этапов для аналогичного проекта.</p><div class="process-canvas ${playing?'is-playing':'is-paused'}"><svg class="process-connectors" viewBox="0 0 1000 ${height}" preserveAspectRatio="none" aria-hidden="true">${paths.map((d,i)=>`<path d="${d}" class="${i<step?'passed':''}"/>`).join('')}${playing&&step<paths.length?`<circle class="process-packet" r="6"><animateMotion dur="${3/speed}s" repeatCount="indefinite" path="${paths[step]}"/></circle>`:''}</svg><div class="process-stages">${flow.stages.map((s,i)=>`<button class="process-stage ${i===step?'is-current':i<step?'is-complete':'is-waiting'} ${s.human?'is-human':''}" data-step="${i}" style="grid-column:${positions[i].col+1};grid-row:${positions[i].row+1}" aria-pressed="${i===step}" aria-label="Этап ${i+1}: ${escape(s.label)}"><span class="process-stage-top"><span class="process-symbol">${glyph(s.kind)}</span><span class="process-stage-status">${i<step?'Готово':i===step?(playing?'В работе':'Текущий этап'):'Ожидает'}</span></span><strong>${escape(s.label)}</strong><span class="process-actor">${escape(s.actor)}</span><span class="process-payload">${i===step?'<i aria-hidden="true"></i>':''}${escape(i===0?flow.item:s.output)}</span><span class="process-work-bar" aria-hidden="true"></span></button>`).join('')}</div></div><div class="process-current"><div class="process-current-label">${glyph(stage.kind)}<span>${stage.human?'Проверка человеком':'Текущий этап'}</span></div><p>${escape(stage.description)}</p><span class="process-result">Результат: ${escape(stage.output)}</span></div><div class="process-controls"><div class="playback-buttons"><button class="button primary" data-play aria-label="${playing?'Приостановить анимацию':'Запустить анимацию'}">${playing?'Пауза':'Смотреть процесс'}</button><button class="small-button" data-process-prev ${step===0?'disabled':''}>Предыдущий этап</button><button class="small-button" data-process-next ${step===flow.stages.length-1?'disabled':''}>Следующий этап</button><button class="icon-button" data-process-reset aria-label="Начать процесс сначала">↺</button></div><label class="process-speed">Скорость<select data-process-speed aria-label="Скорость анимации"><option value="0.75" ${speed===.75?'selected':''}>0,75×</option><option value="1" ${speed===1?'selected':''}>1×</option><option value="1.5" ${speed===1.5?'selected':''}>1,5×</option><option value="2" ${speed===2?'selected':''}>2×</option></select></label></div><div class="process-overall-progress" role="progressbar" aria-label="Прогресс процесса" aria-valuemin="0" aria-valuemax="${flow.stages.length}" aria-valuenow="${step+1}"><span style="width:${(step+1)/flow.stages.length*100}%"></span></div></section>`;
}
