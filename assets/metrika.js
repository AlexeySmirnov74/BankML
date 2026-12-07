const counterId = 114928471;
const tagUrl = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`;
const enabled = location.origin === 'https://bankml.ru';
let lastUrl = location.href;

if (enabled) {
  if (!window.ym) {
    window.ym = function () {
      (window.ym.a ||= []).push(arguments);
    };
    window.ym.l = Date.now();
  }

  if (![...document.scripts].some(script => script.src === tagUrl)) {
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = tagUrl;
    document.head.append(tag);
  }

  window.ym(counterId, 'init', {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: lastUrl,
    accurateTrackBounce: true,
    trackLinks: true
  });
}

export function trackMetrikaPage() {
  const url = location.href;
  if (!enabled || url === lastUrl) return;
  window.ym(counterId, 'hit', url, { referer: lastUrl, title: document.title });
  lastUrl = url;
}
