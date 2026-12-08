import { safe } from '../assets/demo.js';
import { bankPageUrl, projectPageUrl, publicPageUrl, siteOrigin, socialMetadata, structuredPageData } from '../assets/page-metadata.js';
import { directoryPageCount, directoryPath } from '../assets/catalog-pagination.js';

export function renderPageHead(template, metadata, content = {}) {
  return template.replace('</head>', () => {
    const common = [
      `<title>${safe(metadata.title)}</title>`,
      `<meta name="description" content="${safe(metadata.description)}">`,
      `<meta name="robots" content="${metadata.robots || 'max-image-preview:large'}">`
    ];
    if (metadata.url) {
      common.push(`<link rel="canonical" href="${safe(metadata.url)}">`);
      const { graph, twitter } = socialMetadata(metadata);
      for (const [attribute, tags] of [['property', graph], ['name', twitter]]) {
        for (const [key, value] of Object.entries(tags)) common.push(`<meta ${attribute}="${key}" content="${safe(value)}">`);
      }
      common.push(`<script type="application/ld+json">${structuredPageData(metadata, content)}</script>`);
    }
    return `  ${common.join('\n  ')}\n</head>`;
  });
}

export function sitemapXml(pages, ideas, banks = []) {
  const directoryPages = pages.includes('scenarios')
    ? Array.from({ length: directoryPageCount(ideas.length) - 1 }, (_, index) => siteOrigin + directoryPath({}, index + 2))
    : [];
  const urls = [...pages.map(publicPageUrl), ...directoryPages, ...banks.map(bankPageUrl), ...ideas.map(idea => projectPageUrl(idea.id))];
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => `  <url><loc>${safe(url)}</loc></url>`), '</urlset>', ''].join('\n');
}
