import { isVideoSource } from './source-video.js';

function videoTime(url) {
  const rawTime = url.searchParams.get('t') ?? url.searchParams.get('start');
  if (!/^\d+s?$/.test(rawTime ?? '')) return null;
  const seconds = Number(rawTime.replace(/s$/, ''));
  if (!Number.isSafeInteger(seconds) || seconds < 1) return null;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  const clock = [hours ? `${hours}:${String(minutes).padStart(2, '0')}` : minutes, String(remainder).padStart(2, '0')].join(':');
  return { kind: 'time', label: `Таймкод ${clock}` };
}

export function sourceLocator(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  if (isVideoSource(value)) return videoTime(url);

  const page = /^#page=([1-9]\d*)(?:&|$)/.exec(url.hash)?.[1];
  if (page && Number.isSafeInteger(Number(page))) return { kind: 'page', label: `Страница ${page} в PDF` };
  if (/:~:text=[^&]+/.test(url.hash)) return { kind: 'text', label: 'Фрагмент статьи' };
  return null;
}
