export const directoryPageSize = 24;
export const directoryFilters = ['search', 'type', 'bank', 'status', 'measure', 'task', 'data', 'technology', 'topic'];

export function directoryPageNumber(value) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function directoryPageInPath(pathname) {
  const match = /^\/scenarios(?:\/page\/([1-9]\d*))?\/?$/.exec(pathname);
  return match ? directoryPageNumber(match[1]) : null;
}

export function directoryPageCount(count) {
  return Math.max(1, Math.ceil(count / directoryPageSize));
}

export function directoryPageBounds(count, requestedPage) {
  const pages = directoryPageCount(count);
  const page = Math.min(directoryPageNumber(requestedPage), pages);
  return { page, pages, start: (page - 1) * directoryPageSize, end: Math.min(page * directoryPageSize, count) };
}

export function directoryPath(filters = {}, page = 1) {
  const params = new URLSearchParams();
  for (const key of directoryFilters) {
    if (filters[key] && filters[key] !== 'all') params.set(key === 'search' ? 'q' : key, filters[key]);
  }
  if (!params.size) return page > 1 ? `/scenarios/page/${page}/` : '/scenarios/';
  if (page > 1) params.set('page', page);
  return `/scenarios/?${params}`;
}
