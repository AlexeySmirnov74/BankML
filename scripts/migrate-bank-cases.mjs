import{readFile,writeFile}from'node:fs/promises';import{enrichIdeas}from'./bank-profiles.mjs';import{validateIdeasSchema}from'./validate-content.mjs';
const ideas=JSON.parse(await readFile('data/ideas.json','utf8')),demos=JSON.parse(await readFile('data/demos.json','utf8'));
enrichIdeas(ideas,demos);await validateIdeasSchema(ideas);
await writeFile('data/ideas.json',JSON.stringify(ideas,null,2)+'\n');
const salaries=JSON.parse(await readFile('data/salaries.json','utf8'));salaries.salaryBasis='gross';
for(const role of [{id:'contact_operator',name:'Оператор контакт-центра',low:80000,base:100000,high:140000,department:'Операционный бизнес'},{id:'operations_analyst',name:'Специалист банковских операций / аналитик процесса',low:140000,base:180000,high:260000,department:'Операционный бизнес'}])if(!salaries.roles.some(r=>r.id===role.id))salaries.roles.push({...role,note:'Учебное бюджетное допущение для экономики процесса, не статистика офферов. Оклад gross на полную ставку, заменить вводными банка.'});
await writeFile('data/salaries.json',JSON.stringify(salaries,null,2)+'\n');console.log('Шаг 2: 100 Business Case + ADR обогащены; 70 первичных публикаций сохранены.');
