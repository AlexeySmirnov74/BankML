import assert from 'node:assert/strict';
import test from 'node:test';
import { sourceHealthNotice } from '../assets/source-health.js';
import { checkSources, inspectSource } from '../scripts/check-sources.mjs';

const source = 'https://example.test/research/article';

test('Отсутствие источника подтверждается GET, даже если HEAD завершился ошибкой', async () => {
  const methods = [];
  const missing = await inspectSource(source, async (url, { method }) => {
    methods.push(method);
    return { status: 404, url };
  });
  assert.deepEqual(methods, ['HEAD', 'GET']);
  assert.equal(missing.status, 'broken');
  assert.equal(missing.httpStatus, 404);
  const restored = await inspectSource(source, async (url, { method }) => ({
    status: method === 'HEAD' ? 410 : 200,
    url
  }));
  assert.equal(restored.status, 'available');
  const inconclusive = await inspectSource(source, async (url, { method }) => {
    if (method === 'GET') throw new Error('Сеть недоступна');
    return { status: 404, url };
  });
  assert.equal(inconclusive.status, 'unreachable');
});

test('Ограничения, ошибки сети и пустые ответы отделены от удалённых источников', async () => {
  for (const [status, kind] of [
    [403, 'restricted'], [429, 'rate-limited'], [503, 'temporary-failure'], [204, 'needs-review']
  ]) {
    const result = await inspectSource(source, async url => ({ status, url }));
    assert.equal(result.status, kind);
    assert.equal(result.httpStatus, status);
  }
  const methods = [];
  await inspectSource(source, async (url, { method }) => {
    methods.push(method);
    return { status: 429, url };
  });
  assert.deepEqual(methods, ['HEAD']);
  const invalid = await inspectSource('https://user:password@example.test/article', () => {
    assert.fail('Учётные данные не отправляются');
  });
  assert.equal(invalid.status, 'invalid-url');
});

test('Перенаправление проверяется по конечному адресу, а не только по коду ответа', async () => {
  for (const destination of ['https://example.test/', 'https://example.test/ru/index.html', 'https://example.test/login']) {
    const methods = [];
    const result = await inspectSource(source, async (_, { method }) => {
      methods.push(method);
      return { status: 200, url: destination };
    });
    assert.deepEqual(methods, ['HEAD', 'GET']);
    assert.equal(result.status, 'needs-review');
    assert.equal(result.finalUrl, destination);
    assert.ok(result.reason);
  }
  for (const destination of ['https://example.test/archive/article', 'https://example.test/?p=141']) {
    const result = await inspectSource(source, async () => ({ status: 200, url: destination }));
    assert.equal(result.status, 'available');
  }
  const differingMethods = await inspectSource(source, async (_, { method }) => ({
    status: 200,
    url: method === 'HEAD' ? 'https://example.test/' : source
  }));
  assert.equal(differingMethods.status, 'available');
});

test('В карточке появляется только датированное сообщение об отсутствующем источнике', async () => {
  const checkedAt = '2026-12-07T04:13:00.000Z';
  const text = sourceHealthNotice({ status: 'broken', httpStatus: 410, checkedAt });
  assert.match(text, /Ссылка не открылась при проверке 7 декабря 2026 г\./);
  for (const report of [
    undefined,
    { status: 'broken', httpStatus: 410 },
    { status: 'restricted', httpStatus: 403, checkedAt },
    { status: 'rate-limited', httpStatus: 429, checkedAt },
    { status: 'needs-review', httpStatus: 200, checkedAt },
    { status: 'available', httpStatus: 200, checkedAt }
  ]) {
    assert.equal(sourceHealthNotice(report), '');
  }
  const [entry] = await checkSources([source], 1, async url => ({ status: 404, url }));
  assert.equal(entry.status, 'broken');
  assert.ok(Number.isFinite(Date.parse(entry.checkedAt)));
});
