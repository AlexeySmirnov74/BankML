import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { sourceLocator } from '../assets/source-locator.js';

const ideas = JSON.parse(readFileSync(new URL('../data/ideas.json', import.meta.url), 'utf8'));
const sourceFor = id => ideas.find(idea => idea.id === id)?.implementation?.sourceUrl;

test('Отображает страницу PDF, фрагмент статьи и время начала доклада', () => {
  assert.deepEqual(sourceLocator(sourceFor('ru-alfa-operator-ai-coaching')), { kind: 'page', label: 'Страница 13 в PDF' });
  assert.deepEqual(sourceLocator(sourceFor('ru-vtb-mobile-identity-ocr')), { kind: 'text', label: 'Фрагмент статьи' });
  assert.deepEqual(sourceLocator(sourceFor('ru-gazprombank-aml-payment-ner')), { kind: 'text', label: 'Фрагмент статьи' });
  assert.deepEqual(sourceLocator(sourceFor('ru-rshb-svoe-new-customer-search-ranking')), { kind: 'time', label: 'Таймкод 7:52' });
  const conferenceUrl = ideas.find(idea => idea.id === 'ru-vtb-sme-public-feedback-analysis')?.implementation?.conference?.url;
  assert.deepEqual(sourceLocator(conferenceUrl), { kind: 'time', label: 'Таймкод 4:15:52' });
});

test('Обычная статья, видео без таймкода и неизвестное значение обходятся без плашки', () => {
  for (const source of [undefined, 'not a URL', 'javascript:void(0)', 'https://example.org/news#contacts',
    'https://example.org/article?t=472', 'https://example.org/document.pdf#page=0',
    'https://www.youtube.com/watch?v=R0MHPxCsYYI', 'https://www.youtube.com/watch?v=R0MHPxCsYYI&t=-10']) {
    assert.equal(sourceLocator(source), null, source);
  }
});
