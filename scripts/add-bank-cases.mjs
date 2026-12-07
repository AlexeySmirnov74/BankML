import {
  compileNewBankCases, prepareCatalogueWrite, publishCatalogue,
  readNewBankCases, readProjectFiles
} from './bank-case-content.mjs';
import {readBankExampleVariants} from './bank-example-variants.mjs';
import {readPublishedBankCases} from './conference-cases.mjs';

const [previousCases, [ideas, demos, designs]] = await Promise.all([readNewBankCases(), readProjectFiles()]);
const publishedCases = await readPublishedBankCases(ideas, designs);
const cases = [...previousCases, ...publishedCases];
const catalogue = compileNewBankCases(cases, ideas, demos, designs, await readBankExampleVariants(cases));
const files = await prepareCatalogueWrite(catalogue);
const check = process.argv.includes('--check');
if (!check) await publishCatalogue(files);
console.log(JSON.stringify({
  mode: check ? 'check' : 'write',
  projects: catalogue.ideas.length,
  verifiedCaseEntries: cases.length,
  conferenceCaseEntries: publishedCases.filter(row => row.conference).length,
  updatedDiagrams: catalogue.changedIds.size * 2
}));
