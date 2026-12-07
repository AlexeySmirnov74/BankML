import { safe } from './demo.js';

export function projectThumbnail(idea, described = false) {
  if (!idea.thumbnail) return '';
  const slug = encodeURIComponent(idea.id);
  const version = encodeURIComponent(idea.thumbnail.version);
  const label = described ? `role="img" aria-label="${safe(idea.thumbnail.description)}"` : 'aria-hidden="true"';
  return `<svg class="project-thumbnail" viewBox="0 0 64 64" width="150" height="150" focusable="false" ${label}><use href="./assets/project-pictograms.svg?v=${version}#${slug}"/></svg>`;
}
