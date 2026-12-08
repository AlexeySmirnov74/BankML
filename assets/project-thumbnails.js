export function projectThumbnail(idea) {
  if (!idea.thumbnail) return '';
  const slug = encodeURIComponent(idea.id);
  const version = encodeURIComponent(idea.thumbnail.version);
  return `<svg class="project-thumbnail" viewBox="0 0 64 64" width="150" height="150" focusable="false" aria-hidden="true"><use href="/assets/pictograms/${version}.svg#${slug}"/></svg>`;
}
