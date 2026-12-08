import { pageTitles } from './pages.js';
import { bankPagePath, casesByBank } from './bank-directory.js';
import { directoryPageBounds, directoryPath } from './catalog-pagination.js';

export const siteOrigin = 'https://bankml.ru';
export const siteName = 'BankML';
const language = 'ru-RU';
const siteId = `${siteOrigin}/#website`;
const collectionPages = new Set(['scenarios', 'ideas', 'banks', 'bank', 'models', 'changes']);

const descriptions = {
  home: 'Практический справочник ИИ для банков. Разборы процессов со структурой данных, планом запуска, подбором оборудования и оценкой затрат.',
  scenarios: 'Каталог ИИ-проектов для банков. Найдите процесс по задаче, типу данных или технологии и посмотрите, какие данные и ресурсы нужны для запуска.',
  ideas: 'Идеи ИИ-проектов BankML. Структура данных, подходы к автоматизации и план пилота для банковских процессов.',
  banks: 'Кейсы применения ИИ в российских банках. Найдите банк, откройте первичную публикацию и посмотрите разбор похожего проекта.',
  glossary: 'Словарь терминов банковских ИИ-проектов. Простые определения FTE, TCO, GPU, RAG, метрик качества и других понятий справочника.',
  hardware: 'Подберите банковские ИИ-проекты под имеющиеся видеокарты, процессоры, память и серверы. Сравните требования для прототипа, пилота и эксплуатации.',
  models: 'Справочник языковых моделей с доступными весами. Оцените, какие LLM помещаются на ваши GPU при выбранном формате весов, контексте и параллельности.',
  start: 'Пять шагов от выбора банковского процесса до требований к ИИ-проекту. Структура данных, подбор ресурсов, расчёт бюджета и критерии приёмки.',
  method: 'Методика BankML. Как рассчитываются оборудование, ФОТ и TCO, откуда взяты исходные сведения и какие допущения уточнить перед пилотом.',
  changes: 'История обновлений справочника BankML. Изменения в каталоге банковских кейсов, поиске, подборе ресурсов и расчётах.'
};

export const notFoundMetadata = Object.freeze({
  title: 'Страница не найдена · BankML',
  description: 'Запрошенная страница отсутствует. Откройте каталог BankML и найдите нужный банковский ИИ-проект.',
  robots: 'noindex, follow'
});

export function publicPageUrl(page) {
  return `${siteOrigin}${page === 'home' ? '/' : `/${page}/`}`;
}

export function projectPageUrl(id) {
  return `${siteOrigin}/projects/${id}/`;
}

export function bankPageUrl(bank) {
  const path = bankPagePath(bank);
  if (!path) throw new Error(`Unknown bank: ${bank}`);
  return siteOrigin + path;
}

function socialImage(file, version) {
  return `${siteOrigin}/assets/social/${version ? `${version}/` : ''}${file}.png`;
}

export function publicPageMetadata(page, version, directoryPage = 1) {
  if (!Object.hasOwn(descriptions, page) || !Object.hasOwn(pageTitles, page)) throw Error('Missing metadata for ' + page);
  const paginated = page === 'scenarios' && directoryPage > 1;
  const name = paginated ? `${pageTitles[page]} · Страница ${directoryPage}` : pageTitles[page];
  return {
    name, title: page === 'home' ? 'BankML — практический справочник по ИИ для банков' : `${name} · ${siteName}`,
    description: paginated ? `${descriptions[page]} Страница ${directoryPage}.` : descriptions[page],
    url: paginated ? siteOrigin + directoryPath({}, directoryPage) : publicPageUrl(page),
    image: socialImage(page === 'home' ? 'bankml' : `page-${page}`, version), imageAlt: name, type: 'website'
  };
}

export function projectPageMetadata(idea, version) {
  const name = idea.title.trim();
  return {
    name, title: `${name} · ${siteName}`, description: idea.summary.trim().replace(/\s+/g, ' '), url: projectPageUrl(idea.id),
    image: socialImage(idea.id, version), imageAlt: name, type: 'article'
  };
}

export function bankPageMetadata(bank, version) {
  return {
    name: bank, title: `${bank} · Кейсы ИИ и ML · ${siteName}`,
    description: `${bank} в BankML. Кейсы применения ИИ и машинного обучения со ссылками на первичные публикации, доклады и разборы проектов.`,
    url: bankPageUrl(bank), image: socialImage('page-banks', version), imageAlt: pageTitles.banks, type: 'website'
  };
}

function limit(text, max) {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1);
  const space = head.lastIndexOf(' ');
  return (space > max / 2 ? head.slice(0, space) : head) + '…';
}

export function socialMetadata({ title, description, url, image, imageAlt, type }) {
  return {
    graph: {
      'og:site_name': siteName, 'og:type': type, 'og:locale': 'ru_RU', 'og:title': title, 'og:description': description,
      'og:url': url, 'og:image': image, 'og:image:type': 'image/png', 'og:image:width': '1200', 'og:image:height': '630',
      'og:image:alt': imageAlt
    },
    twitter: {
      'twitter:card': 'summary_large_image', 'twitter:title': limit(title, 70), 'twitter:description': limit(description, 200),
      'twitter:image': image, 'twitter:image:alt': limit(imageAlt, 420)
    }
  };
}

export function structuredPageData(metadata, { page, project, bank, ideas = [], directoryPage = 1 } = {}) {
  const { url, name, description, image, imageAlt } = metadata;
  const pageNode = {
    '@type': collectionPages.has(page) ? 'CollectionPage' : 'WebPage', '@id': `${url}#webpage`, url,
    name, description, inLanguage: language, isPartOf: { '@id': siteId }
  };
  const graph = [pageNode];
  if (page === 'home') graph.push({
    '@type': 'WebSite', '@id': siteId, url, name: siteName, alternateName: 'Практический справочник для банков',
    description, inLanguage: language
  });
  if (page === 'scenarios' || page === 'ideas' || page === 'bank') {
    const entries = page === 'bank' ? casesByBank(ideas, bank) : page === 'ideas' ? ideas.filter(idea => !idea.implementation) : ideas;
    const { start, end } = page === 'scenarios' ? directoryPageBounds(entries.length, directoryPage) : { start: 0, end: entries.length };
    pageNode.mainEntity = {
      '@type': 'ItemList', numberOfItems: entries.length,
      itemListElement: entries.slice(start, end).map((idea, index) => ({
        '@type': 'ListItem', position: start + index + 1, name: idea.title, item: projectPageUrl(idea.id)
      }))
    };
  }
  if (project) {
    pageNode.mainEntity = { '@id': `${url}#guide` };
    const publication = project.implementation;
    graph.push({
      '@type': 'TechArticle', '@id': pageNode.mainEntity['@id'], headline: name, description,
      articleSection: project.category, url, inLanguage: language, mainEntityOfPage: { '@id': pageNode['@id'] },
      image: { '@type': 'ImageObject', url: image, caption: imageAlt, width: 1200, height: 630 },
      ...(publication?.sourceUrl ? { citation: { '@type': 'CreativeWork', name: publication.sourceTitle, url: publication.sourceUrl } } : {})
    });
  }
  if (project || page === 'bank') {
    pageNode.breadcrumb = { '@id': `${url}#breadcrumb` };
    const parent = project ? ['Все сценарии', publicPageUrl('scenarios')] : ['Банки и кейсы', publicPageUrl('banks')];
    graph.push({
      '@type': 'BreadcrumbList', '@id': pageNode.breadcrumb['@id'],
      itemListElement: [[siteName, publicPageUrl('home')], parent, [name, url]]
        .map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item }))
    });
  }
  // Escape HTML delimiters before placing the non-executable JSON-LD in a script data block.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
}
