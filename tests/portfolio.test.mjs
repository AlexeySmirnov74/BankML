import assert from 'node:assert/strict';
import test from 'node:test';
import { money } from '../assets/model.js';
import {
  buildPortfolioXlsx, PORTFOLIO_NOTE_LIMIT, portfolioRows, portfolioTotals, portfolioView
} from '../assets/portfolio.js';

const projects = [
  { id: 'classification', title: 'Классификация' },
  { id: 'knowledge', title: 'Поиск по документам' }
];
const classification = {
  economics: { buildCost: 98_350.55, tco36: 1_546_200.60, infraCapex: 0, opex: 42_000.68 }
};

test('Портфель отделяет недоступные оценки от реальных нулевых расходов', () => {
  const rows = portfolioRows(projects, {
    estimateFor: idea => idea.id === 'classification' ? classification : null,
    statusFor: () => 'error',
    noteFor: id => id === 'knowledge' ? '<Уточнить> "объём"' : ''
  });
  const infra = portfolioTotals(rows).find(({field}) => field === 'infraCapex');
  const total = portfolioTotals(rows).find(({field}) => field === 'tco36');
  assert.equal(infra.calculated, 1);
  assert.equal(infra.amount, 0);
  assert.equal(total.amount, 1_546_201);
  assert.equal(rows[1].values.opex, null);
  const html = portfolioView(rows);
  assert.ok(html.includes(money(1_546_201)));
  assert.ok(html.includes('Оценено 1 из 2'));
  assert.ok(html.includes('data-portfolio-retry="knowledge"'));
  assert.ok(html.includes('class="ym-hide-content"'));
  assert.ok(html.includes('id="portfolio-note-knowledge" class="ym-disable-keys"'));
  assert.ok(html.includes('value="&lt;Уточнить&gt; &quot;объём&quot;"'));
  assert.equal(portfolioTotals(portfolioRows(projects, { estimateFor: () => null }))[0].amount, null);
});

test('Excel сохраняет ту же сумму, доступность оценок и рабочую заметку', () => {
  const rows = portfolioRows(projects, {
    estimateFor: idea => idea.id === 'classification' ? classification : null,
    noteFor: () => '=Уточнить данные'
  });
  const workbook = Buffer.from(buildPortfolioXlsx(rows));
  assert.equal(workbook.subarray(0, 2).toString(), 'PK');
  const text = workbook.toString('utf8');
  assert.ok(text.includes('<v>1546201</v>'));
  assert.ok(text.includes('Состояние'));
  assert.ok(text.includes('Загружаем оценку'));
  assert.ok(text.includes('=Уточнить данные'));
  assert.ok(text.includes('Target="https://bankml.ru/projects/classification/"'));
  assert.ok(!text.includes('<f>'));
  const longNote = portfolioRows([projects[0]], {
    estimateFor: () => classification,
    noteFor: () => 'а'.repeat(PORTFOLIO_NOTE_LIMIT + 10)
  })[0].note;
  assert.equal(longNote.length, PORTFOLIO_NOTE_LIMIT);
});
