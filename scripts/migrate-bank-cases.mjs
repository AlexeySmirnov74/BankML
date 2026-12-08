import { readFile, writeFile } from 'node:fs/promises';
import { enrichIdeas } from './bank-profiles.mjs';
import { projectEditorial } from './project-editorial.mjs';
import { validateIdeasSchema } from './validate-content.mjs';

const read = async path => JSON.parse(await readFile(path, 'utf8'));
const [ideas, contracts, salaries] = await Promise.all([
  read('data/ideas.json'), read('data/project-contracts.json'), read('data/salaries.json')
]);

enrichIdeas(ideas, Object.values(contracts));
const updated = ideas.map(idea => projectEditorial(idea, contracts[idea.id]));
await validateIdeasSchema(updated);
salaries.salaryBasis = 'gross';
const processRoles = [
  {id:'contact_operator', name:'Оператор контакт-центра', low:80000, base:100000, high:140000, department:'Операционный бизнес'},
  {id:'operations_analyst', name:'Специалист банковских операций / аналитик процесса', low:140000, base:180000, high:260000, department:'Операционный бизнес'}
];
for (const role of processRoles) {
  if (salaries.roles.some(existing => existing.id === role.id)) continue;
  salaries.roles.push({...role, note:'Плановый оклад gross на полную ставку для расчёта. Уточнить по данным организации.'});
}

await writeFile('data/ideas.json', JSON.stringify(updated, null, 2) + '\n');
await writeFile('data/salaries.json', JSON.stringify(salaries, null, 2) + '\n');
console.log(`Плановые профили обновлены для ${ideas.length} проектов.`);
