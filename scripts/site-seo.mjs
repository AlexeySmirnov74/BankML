import { safe } from '../assets/demo.js';
import { projectPageUrl, publicPageUrl, siteOrigin, socialMetadata, structuredPageData } from '../assets/page-metadata.js';

export function renderPageHead(template, metadata, content = {}) {
  return template.replace(/<head>([\s\S]*?)<\/head>/i, (_, head) => {
    const kept = head
      .replace(/\s*<title>[\s\S]*?<\/title>/gi, '')
      .replace(/\s*<meta (?:name="(?:description|robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/gi, '')
      .replace(/\s*<link rel="canonical"[^>]*>|\s*<base [^>]+>/gi, '')
      .trimEnd();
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
    return `<head>\n  <base href="/">${kept}\n  ${common.join('\n  ')}\n</head>`;
  });
}

export function sitemapXml(pages, ideas) {
  const urls = [...pages.map(publicPageUrl), ...ideas.map(idea => projectPageUrl(idea.id))];
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => `  <url><loc>${safe(url)}</loc></url>`), '</urlset>', ''].join('\n');
}

export const robotsText = `User-agent: *\nAllow: /\nClean-param: tab /projects/\nSitemap: ${siteOrigin}/sitemap.xml\n`;
