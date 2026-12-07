const checkDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' });

export function sourceHealthNotice(health) {
  if (health?.status !== 'broken' || ![404, 410].includes(health.httpStatus)) return '';
  const timestamp = typeof health.checkedAt === 'string' ? Date.parse(health.checkedAt) : NaN;
  if (!Number.isFinite(timestamp)) return '';
  return `<p class="publication-meta source-health-note">Ссылка не открылась при проверке ${checkDate.format(timestamp)}.</p>`;
}
