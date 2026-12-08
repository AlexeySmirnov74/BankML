const counterId = 114928471;
const pageUrl = () => location.href.split('#', 1)[0];
let lastUrl = pageUrl();

export function trackMetrikaPage() {
  const url = pageUrl();
  if (typeof window.ym !== 'function' || url === lastUrl) return;
  window.ym(counterId, 'hit', url, { referer: lastUrl, title: document.title });
  lastUrl = url;
}
