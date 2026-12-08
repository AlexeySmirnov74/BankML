import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { estimate } from '../assets/model.js';
import { catalogView, tabs } from '../assets/views.js';

const teaching = 'учебн(?:ый|ого|ому|ым|ом|ая|ой|ою|ую|ое|ые|ых|ыми)';
const created = 'демонстрационн\\p{L}*|синтетическ\\p{L}*|вымышленн\\p{L}*|выдуманн\\p{L}*';
const demo = 'демо(?:[ -]?(?:стенд|данн|сценари|верси|пример|материал|запис|отч[её]т|таблиц)\\p{L}*)?|demo';
const legacyRecord = '(?:case|doc)-(?:[a-z0-9]+-)+[0-9]+|(?:q|self|id|audio|pay)-26-\\d{1,5}|atb-app-\\d{3}|dos-641|login-8421[78]|img-\\d{6}-[a-z0-9]+-\\d{2}';
const markers = new RegExp(`(?<![\\p{L}\\d])(?:${legacyRecord}|${teaching}|${created}|${demo})(?![\\p{L}\\d])`, 'giu');

const trainingTerms = new RegExp(`${teaching}\\s+(?:курс|блок|модул|программ|сред|упражнен|задани|пособи|интерфейс)\\p{L}*`, 'giu');
const dataGenerator = /(?:^|[\\/])ru-sber-syntdata-tabular-generator(?=[./\\ ]|$)/u;
const generatorMetrics = /Тесты, воспроизводимые на синтетических данных|Согласованные тесты, воспроизведённые на синтетических данных с ожидаемым результатом|Целостность синтетических таблиц|все проверенные синтетические строки соответствующего типа/giu;
const domainTerms = [
  'Big Demo',
  'Демо-форум Недели контактных центров',
  'Демо-форуме Недели контактных центров',
  'учебный ИИ-ассистент «Финт»',
  'учебные финансовые вопросы в чате',
  'учебном режиме ассистент имитирует клиента',
  'учебный бот анализирует ответ',
  'в учебном звонке проверяет ответ',
  'синтетического голоса на входящей линии',
  'синтетические задачи по программированию для обучения GigaChat',
  'синтетические задачи по программированию для обучения…',
  'связанный набор синтетических строк и отчёт о пригодности генератора',
  'Для проверки качества используют в том числе синтетические аномалии.',
  'Для уменьшения зависимости от реальных фотографий при обучении используется синтетический набор изображений.',
  'Доклад описывает обучение модели чтения банковских карт на синтетических данных и доставку решения в действующий клиентский продукт.'
];
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const collapse = value => value.replace(/\s+/gu, ' ').trim();
const link = /https?:\/\/[^\s"'<>]+/giu;
const metaText = /^(?:description|og:(?:title|description|image:alt)|twitter:(?:title|description|image:alt))$/i;
const visibleAttribute = /^(?:title|alt|aria-label|aria-description|placeholder|value)$/i;
const hasVisibleAttribute = /\s(?:title|alt|aria-label|aria-description|placeholder|value)\s*=/iu;
const htmlTag = /<[\w/!][^'">]*(?:"[^"]*"[^'">]*|'[^']*'[^'">]*)*>/gu;
const attribute = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gu;
const entity = /&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/giu;
const entityNames = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function htmlText(value) {
  return value.replace(entity, (whole, code) => {
    code = code.toLowerCase();
    if (!code.startsWith('#')) return entityNames[code] ?? whole;
    const number = code.startsWith('#x') ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return number <= 0x10ffff ? String.fromCodePoint(number) : whole;
  });
}

function readAttributes(markup) {
  return Object.fromEntries([...markup.matchAll(attribute)].map(([, key, quoted, single, plain]) =>
    [key.toLowerCase(), htmlText(quoted ?? single ?? plain)]));
}

export function createPublicLanguageAudit(ideas = []) {
  const references = ideas.flatMap(({ implementation }) => implementation ? [
    implementation.sourceTitle, implementation.sourcePublisher, implementation.conference?.name
  ] : []).filter(value => typeof value === 'string' && [...value.matchAll(markers)].length);
  const citations = new RegExp([...new Set([...domainTerms, ...references].map(collapse))]
    .sort((a, b) => b.length - a.length).map(escapeRegex).join('|'), 'giu');
  const findings = [];

  function text(value, where) {
    if (typeof value !== 'string' || value.search(markers) < 0) return;
    const visible = collapse(value.replace(link, ' '));
    const mask = phrase => ' '.repeat(phrase.length);
    const editorialText = visible.replace(citations, mask).replace(trainingTerms, mask);
    const masked = dataGenerator.test(where) ? editorialText.replace(generatorMetrics, mask) : editorialText;
    for (const { 0: term, index } of masked.matchAll(markers)) {
      const start = Math.max(0, index - 48);
      const end = Math.min(visible.length, index + term.length + 56);
      findings.push({ where, term, context: visible.slice(start, end) });
    }
  }

  function data(value, where) {
    if (typeof value === 'string') {
      text(value, where);
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) data(child, `${where}.${key}`);
    }
  }

  function html(markup, where) {
    const body = markup.replace(/<!--[\s\S]*?-->/gu, ' ')
      .replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/giu, (whole, attrs, body) => {
        if (readAttributes(attrs).type?.toLowerCase() === 'application/ld+json') {
          data(JSON.parse(body), `${where} JSON-LD`);
        }
        return ' ';
      })
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/giu, ' ')
      .replace(htmlTag, tag => {
        const separator = /^<wbr\b/i.test(tag) ? '' : ' ';
        const isMeta = /^<meta\b/i.test(tag);
        if (!isMeta && !hasVisibleAttribute.test(tag)) return separator;
        const attrs = readAttributes(tag);
        if (isMeta && metaText.test(attrs.name ?? attrs.property ?? '')) {
          text(attrs.content, `${where} meta ${attrs.name ?? attrs.property}`);
        }
        for (const [key, value] of Object.entries(attrs)) {
          if (visibleAttribute.test(key)) text(value, `${where} @${key}`);
        }
        return separator;
      });
    text(htmlText(body), where);
  }

  return { text, data, html, findings };
}

export async function auditReleaseLanguage(distDirectory, ideas, { hydrate = false } = {}) {
  const audit = createPublicLanguageAudit(ideas);
  const entries = await readdir(distDirectory, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(?:html|svg)$/i.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    audit.html(await readFile(file, 'utf8'), relative(distDirectory, file));
  }

  const readData = async path => JSON.parse(await readFile(join(distDirectory, path), 'utf8'));
  for (const path of ['data/catalog.json', 'data/search-index.json']) {
    audit.data(await readData(path), path);
  }
  const salary = hydrate ? await readData('data/salaries.json') : undefined;
  for (const { id } of ideas) {
    const path = `data/projects/${id}.json`;
    const payload = await readData(path);
    audit.data(payload, path);
    if (!hydrate) continue;
    const { project, ...contract } = payload;
    const result = estimate(project, salary);
    for (const [tab] of tabs) {
      audit.html(catalogView(project, result, { compare: [], salary, tab }, contract), `${id} / ${tab}`);
    }
  }
  return audit.findings;
}

export async function validateReleaseLanguage(distDirectory, ideas, options) {
  const findings = await auditReleaseLanguage(distDirectory, ideas, options);
  if (!findings.length) return;
  const unique = [...new Map(findings.map(match => [`${match.term}\n${match.context}`, match])).values()];
  const lines = unique.slice(0, 20).map(({ where, term, context }) => `${where}: «${term}» · ${context}`);
  const remaining = unique.length - lines.length;
  const extra = remaining ? `\nЕщё ${remaining} сочетаний слова и контекста.` : '';
  throw new Error(`В публичных материалах найдены обозначения прежних примеров (${findings.length} совпадений).\n${lines.join('\n')}${extra}`);
}
