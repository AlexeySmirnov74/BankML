const counterId = 114928471;
let lastUrl = location.href;

export function trackMetrikaPage() {
  const url = location.href;
  if (typeof window.ym !== 'function' || url === lastUrl) return;
  window.ym(counterId, 'hit', url, { referer: lastUrl, title: document.title });
  lastUrl = url;
}
