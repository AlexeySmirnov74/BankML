import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const projectUrl = 'https://bankml.ru/projects/employee-knowledge/?tab=workflow';
const referrerUrl = 'https://bankml.ru/scenarios/?q=bank%23ml';
const savedScenario = '#s=encoded-scenario-settings';

test('Начальный счётчик Метрики получает страницу и referrer без личных настроек из фрагментов', async () => {
  const template = await readFile(new URL('../templates/index.html', import.meta.url), 'utf8');
  const script = template.match(/<!-- Yandex\.Metrika counter -->\s*<script type="text\/javascript">([\s\S]*?)<\/script>/)[1];
  const calls = [];
  const sandbox = {
    location: { href: projectUrl + savedScenario },
    document: {
      referrer: referrerUrl + savedScenario,
      scripts: [],
      createElement: () => ({}),
      getElementsByTagName: () => [{ parentNode: { insertBefore() {} } }]
    },
    ym: (...args) => calls.push(args)
  };
  sandbox.window = sandbox;
  runInNewContext(script, sandbox);

  assert.equal(calls.length, 1);
  const [, event, config] = calls[0];
  assert.equal(event, 'init');
  assert.equal(config.url, projectUrl);
  assert.equal(config.referrer, referrerUrl);
  assert.equal(sandbox.location.href, projectUrl + savedScenario);
});

test('Переходы Метрики сохраняют параметры страницы и исключают фрагменты из адреса и предыдущей страницы', async t => {
  const calls = [];
  const location = { href: projectUrl + savedScenario };
  for (const [name, value] of Object.entries({ location, document: { title: 'BankML' }, window: { ym: (...args) => calls.push(args) } })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : Reflect.deleteProperty(globalThis, name));
  }
  const { trackMetrikaPage } = await import('../assets/metrika.js');

  trackMetrikaPage();
  location.href = projectUrl + '#s=another-scenario';
  trackMetrikaPage();
  assert.equal(calls.length, 0);

  location.href = referrerUrl + '#s=third-scenario';
  trackMetrikaPage();
  assert.deepEqual(calls, [[114928471, 'hit', referrerUrl, { referer: projectUrl, title: 'BankML' }]]);
  assert.equal(location.href, referrerUrl + '#s=third-scenario');
});
