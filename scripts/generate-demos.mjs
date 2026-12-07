import {core} from './demo-core.mjs';import {major} from './demo-banks-major.mjs';import {other} from './demo-banks-other.mjs';
import {refine} from './demo-refinements.mjs';
import {expandDocumentRecords} from './demo-document-records.mjs';
import {expandVoiceRecords} from './demo-voice-records.mjs';
import {expandKnowledgeRecords} from './demo-knowledge-records.mjs';
import {expandWorkflowRecords} from './demo-workflow-records.mjs';
import {expandStatisticalRecords} from './demo-statistical-records.mjs';
import {readBankExampleVariants} from './bank-example-variants.mjs';
import {readPublishedBankCases} from './conference-cases.mjs';
import {enrichIdeas}from'./bank-profiles.mjs';
import {
  compileNewBankCases, completeDemo, prepareCatalogueWrite,
  publishCatalogue, readNewBankCases, readProjectFiles
} from './bank-case-content.mjs';

const [previousCases, [existingIdeas, existingDemos, existingDesigns]] = await Promise.all([readNewBankCases(), readProjectFiles()]);
const cases = [...previousCases, ...await readPublishedBankCases(existingIdeas, existingDesigns)];
const catalogue = compileNewBankCases(cases, existingIdeas, existingDemos, existingDesigns, await readBankExampleVariants(cases));
const originals = [...core, ...major, ...other];
refine(originals);
for (const expand of [expandDocumentRecords, expandVoiceRecords, expandKnowledgeRecords, expandWorkflowRecords, expandStatisticalRecords]) {
  originals.forEach(expand);
}
const demos = [...originals, ...catalogue.demos.filter(demo => demo.analogApproach)];
const byId = new Map(demos.map(demo => [demo.id, demo]));
for (const idea of catalogue.ideas) {
  const demo = byId.get(idea.id);
  if (!demo) throw Error('Missing ' + idea.id);
  completeDemo(idea, demo);
}
enrichIdeas(catalogue.ideas, demos);
const files = await prepareCatalogueWrite({
  ...catalogue, demos, changedIds: new Set(catalogue.ideas.map(idea => idea.id))
});
await publishCatalogue(files);
console.log(`${demos.length} синтетических проектов; ${demos.reduce((sum,demo)=>sum+demo.stages.length,0)} этапов; ${demos.length * 2} SVG; ${demos.reduce((sum,demo)=>sum+demo.artifacts.length,0)} наборов данных.`);
