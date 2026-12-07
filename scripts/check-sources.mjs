import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const timeoutMs = 12_000;
const verifyWithGet = new Set([204, 205, 401, 403, 404, 405, 410, 501]);
const homePath = /^\/(?:(?:[a-z]{2}(?:-[a-z]{2})?)(?:\/|$))?(?:home|index\.(?:html?|php|aspx))?\/?$/i;
const loginPath = /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:login|log-in|signin|sign-in|auth|oauth|sso)(?:\/|$)/i;

function isPublicHttps(url) {
  return url.protocol === 'https:' && url.username === '' && url.password === '';
}

function isHome(url) {
  return homePath.test(url.pathname) && !url.search && !url.hash;
}

function redirectIssue(source, address) {
  if (!URL.canParse(address)) return 'Некорректный конечный адрес';
  const destination = new URL(address);
  if (!isPublicHttps(destination)) return 'Перенаправление ведёт на адрес без публичного HTTPS';
  if (source.origin === destination.origin && source.pathname === destination.pathname &&
      source.search === destination.search) return undefined;
  if (isHome(destination) && !isHome(source)) return 'Перенаправление на главную страницу вместо материала';
  if (loginPath.test(destination.pathname)) return 'Перенаправление на страницу входа';
}

function classify(status, issue) {
  if ([401, 403, 451].includes(status)) return 'restricted';
  if (status === 429) return 'rate-limited';
  if (status === 408 || status >= 500) return 'temporary-failure';
  if (issue) return 'needs-review';
  if (status === 404 || status === 410) return 'broken';
  if (status >= 200 && status < 300) return 'available';
  return 'needs-review';
}

function unreachableReason(error) {
  const code = String(error.cause?.code || error.code || error.name);
  if (/CERT|TLS|SSL/.test(code)) return 'Проверке мешает доверие сертификату в этой среде';
  if (/TIME|ABORT/i.test(code)) return 'Не получен ответ за время проверки';
  return 'Сетевое соединение из среды проверки не установлено';
}

export async function inspectSource(url, fetcher = fetch) {
  if (typeof url !== 'string' || !URL.canParse(url)) return { url, status: 'invalid-url', httpStatus: null };
  const source = new URL(url);
  if (!isPublicHttps(source)) return { url, status: 'invalid-url', httpStatus: null };

  const signal = AbortSignal.timeout(timeoutMs);
  const request = method => fetcher(url, { method, redirect: 'follow', signal });
  try {
    let response = await request('HEAD').catch(() => null);
    if (!response || verifyWithGet.has(response.status) ||
        (response.status >= 200 && response.status < 300 && redirectIssue(source, response.url || url))) {
      response = await request('GET');
      await response.body?.cancel().catch(() => {});
    }

    const finalUrl = response.url || url;
    const httpStatus = response.status;
    const issue = redirectIssue(source, finalUrl) ||
      ([204, 205].includes(httpStatus) ? 'Сервер ответил без содержимого' : undefined);
    const status = classify(httpStatus, issue);
    return {
      url,
      status,
      httpStatus,
      finalUrl,
      ...(status === 'needs-review' && issue ? { reason: issue } : {})
    };
  } catch (error) {
    return { url, status: 'unreachable', httpStatus: null, reason: unreachableReason(error) };
  }
}

export async function checkSources(list, concurrency = 6, fetcher = fetch) {
  const pending = [...list];
  const results = [];
  await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, async () => {
    while (pending.length) {
      const url = pending.shift();
      const result = await inspectSource(url, fetcher);
      results.push({ ...result, checkedAt: new Date().toISOString() });
    }
  }));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ideas = JSON.parse(await readFile('data/ideas.json', 'utf8'));
  const urls = [...new Set(ideas.flatMap(({ implementation }) => [
    implementation?.sourceUrl,
    implementation?.conference?.url,
    implementation?.videoUrl
  ]).filter(Boolean))];
  const results = await checkSources(urls);
  const report = {
    checkedAt: new Date().toISOString(),
    meaning: 'HTTP responses and redirects only; not verification of the published facts',
    results
  };
  await mkdir('.local', { recursive: true });
  await writeFile('.local/source-health.json', JSON.stringify(report, null, 2) + '\n');
  const counts = {};
  for (const { status } of results) counts[status] = (counts[status] || 0) + 1;
  console.log(JSON.stringify({ sources: urls.length, counts }));
  if (counts['invalid-url']) process.exitCode = 1;
}
