import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicLanguageAudit } from '../scripts/public-project-language.mjs';

test('Проверка замечает прежние обозначения и идентификаторы записей', () => {
  const audit = createPublicLanguageAudit();
  audit.data({ title: 'В учебной заявке пришло синтетическое селфи', contract: {
    note: 'Демонстрационные изображения · вымышленная запись · DEMO_42',
    evidence: 'CASE-MOBILE-ID-02 и DOC-PAYMENT-05, SELF-26-031'
  } }, 'проект');

  assert.deepEqual(audit.findings.map(({ term }) => term), [
    'учебной', 'синтетическое', 'Демонстрационные', 'вымышленная', 'DEMO',
    'CASE-MOBILE-ID-02', 'DOC-PAYMENT-05', 'SELF-26-031'
  ]);
  assert.equal(audit.findings[0].where, 'проект.title');
  assert.match(audit.findings.at(-1).context, /SELF-26-031/);
});

test('Проверяются видимый текст, подписи, метаданные и JSON-LD', () => {
  const audit = createPublicLanguageAudit();
  audit.html(`<!doctype html>
    <meta property="og:description" content="Демонстрационный набор">
    <script type="application/ld+json">{"description":"Проверка CASE-MOBILE-ID-02"}</script>
    <script>const item = 'demo';</script>
    <style>.demo-intro { color: red; }</style>
    <div class="demo-intro" data-demo-json="demo">
      <img alt='Фото: Синтетическое селфи' src="https://example.test/demo-photo.png">
      <p>У&#x447;ебная <b>заявка</b></p>
    </div>`, 'карточка');

  assert.deepEqual(audit.findings.map(({ where, term }) => [where, term]), [
    ['карточка JSON-LD.description', 'CASE-MOBILE-ID-02'],
    ['карточка meta og:description', 'Демонстрационный'],
    ['карточка @alt', 'Синтетическое'],
    ['карточка', 'Учебная']
  ]);
});

test('Источники и рабочие термины сохраняются при проверке', () => {
  const sourceTitle = 'Генерация синтетических временных рядов для решения задачи поиска аномалий';
  const audit = createPublicLanguageAudit([{ implementation: { sourceTitle } }]);
  audit.html(`<p>Нейросетевая озвучка учебных курсов. Ссылка на Big Demo. Выступление на Демо-форуме Недели контактных центров.</p>
    <a target="_blank" href="https://example.test/demo">${sourceTitle}</a>
    <p>В учебном режиме ассистент имитирует клиента.</p>
    <p>ISO-27001, RFC-9110, trace_id и passport_photo_ref.</p>`, 'источники');
  assert.deepEqual(audit.findings, []);

  audit.text(`${sourceTitle}. Для работы нужно синтетическое селфи.`, 'описание входа');
  assert.deepEqual(audit.findings.map(({ term }) => term), ['синтетическое']);
});

test('Метрики генератора данных допускают формулировку по конкретному кейсу', () => {
  const audit = createPublicLanguageAudit();
  audit.text('Целостность синтетических таблиц', 'ru-sber-syntdata-tabular-generator / quality');
  audit.text('Синтетическое селфи', 'ru-sber-syntdata-tabular-generator / data');
  audit.text('Целостность синтетических таблиц', 'другая карточка / quality');
  assert.deepEqual(audit.findings.map(({ term }) => term), ['Синтетическое', 'синтетических']);
});

test('Идентификаторы проверяются при переносах внутри значения', () => {
  const audit = createPublicLanguageAudit();
  audit.html('<code>CASE-<wbr>FINANSOVYY-<wbr>OTCHET-<wbr>01</code> <code>DOC-FINANSOVYY-<wbr/>OTCHET-01</code>', 'карточка');
  assert.deepEqual(audit.findings.map(({ term }) => term), ['CASE-FINANSOVYY-OTCHET-01', 'DOC-FINANSOVYY-OTCHET-01']);
});
