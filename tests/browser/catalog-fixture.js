import {readFileSync} from 'node:fs';

export const ideas=JSON.parse(readFileSync(new URL('../../data/ideas.json',import.meta.url),'utf8'));
const publications=ideas.filter(idea=>idea.implementation);
export const scenarioCount=ideas.length;
export const caseCount=publications.length;
export const ideaCount=scenarioCount-caseCount;
export const bankCount=new Set(publications.map(idea=>idea.implementation.bank)).size;
export const casesForBank=bank=>publications.filter(idea=>idea.implementation.bank===bank).length;
