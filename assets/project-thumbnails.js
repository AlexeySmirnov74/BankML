import { safe } from './demo.js';

export function projectThumbnail(idea, priority = false) {
  if (!idea.thumbnail) return '';
  const slug = encodeURIComponent(idea.id);
  const version = encodeURIComponent(idea.thumbnail.version);
  const alt = priority ? safe(idea.thumbnail.description) : '';
  const loading = priority ? 'eager' : 'lazy';
  return `<img class="project-thumbnail" src="./assets/projects-thumbnails/${slug}.webp?v=${version}" width="150" height="150" alt="${alt}" loading="${loading}" decoding="async"${priority ? ' fetchpriority="high"' : ''}>`;
}
