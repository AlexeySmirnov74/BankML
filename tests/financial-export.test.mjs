import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildFinancialModelXlsx, financialModelFilename } from '../assets/financial-export.js';
import { estimate } from '../assets/model.js';
import { buildXlsx, crc32 } from '../assets/xlsx.js';

const salaries = JSON.parse(readFileSync(new URL('../data/salaries.json', import.meta.url), 'utf8'));
const ideas = JSON.parse(readFileSync(new URL('../data/ideas.json', import.meta.url), 'utf8'));
const decoder = new TextDecoder();

function readWorkbook(bytes) {
  const zip = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(zip.getUint32(end, true), 0x06054b50, 'ZIP central directory terminator');
  const files = new Map();
  let directory = zip.getUint32(end + 16, true);
  for (let count = 0; count < zip.getUint16(end + 10, true); count++) {
    assert.equal(zip.getUint32(directory, true), 0x02014b50, 'ZIP central directory entry');
    const local = zip.getUint32(directory + 42, true);
    const nameSize = zip.getUint16(directory + 28, true);
    const size = zip.getUint32(directory + 24, true);
    const path = decoder.decode(bytes.subarray(directory + 46, directory + 46 + nameSize));
    assert.equal(zip.getUint32(local, true), 0x04034b50, path);
    assert.equal(zip.getUint16(local + 8, true), 0, 'Uncompressed ZIP entry');
    const body = local + 30 + zip.getUint16(local + 26, true) + zip.getUint16(local + 28, true);
    const data = bytes.subarray(body, body + size);
    assert.equal(crc32(data), zip.getUint32(directory + 16, true), path);
    files.set(path, decoder.decode(data));
    directory += 46 + nameSize + zip.getUint16(directory + 30, true) + zip.getUint16(directory + 32, true);
  }
  assert.equal(directory, end);
  return files;
}

const sheet = number => `xl/worksheets/sheet${number}.xml`;

function numericValueAfterLabel(xml, label) {
  const row = [...xml.matchAll(/<row [^>]+>(.*?)<\/row>/gs)]
    .find(([, cells]) => cells.includes(`>${label}</t>`));
  assert.ok(row, label);
  const value = row[1].match(/<v>([^<]+)<\/v>/)?.[1];
  assert.ok(value, label);
  return Number(value);
}

test('книга сохраняет выбранную нагрузку, бюджет и 36 месяцев денежного потока', () => {
  const idea = ideas.find(item => item.id === 'employee-knowledge');
  const estimateNow = estimate(idea, salaries, { monthly: 48500, salaryFactor: 1.4, environment: 'cloud' });
  const files = readWorkbook(buildFinancialModelXlsx(idea, estimateNow));
  const summary = files.get(sheet(1));
  const economics = files.get(sheet(2));
  const parameters = files.get(sheet(5));

  for (const name of ['Сводка', 'Экономика', 'Команда', 'Ресурсы', 'Параметры']) {
    assert.ok(files.get('xl/workbook.xml').includes(`name="${name}"`));
  }
  assert.equal(financialModelFilename(idea.id), 'bankml-employee-knowledge-finmodel.xlsx');
  assert.equal(numericValueAfterLabel(summary, 'Нагрузка в месяц'), 48500);
  assert.equal(numericValueAfterLabel(summary, 'TCO за 36 месяцев, ₽'), Math.round(estimateNow.economics.tco36));
  assert.equal(numericValueAfterLabel(summary, 'Бюджет работодателя за пилот, ₽'), Math.round(estimateNow.staffing.pilot.budget));
  assert.equal(numericValueAfterLabel(economics, 'Всего инвестиций на старте'), Math.round(estimateNow.economics.investment));
  assert.equal(numericValueAfterLabel(economics, 'Закупка (CapEx)'), 0);
  assert.equal(numericValueAfterLabel(parameters, 'Множитель gross-окладов'), 1.4);
  assert.ok(parameters.includes('Корпоративное облако'));
  const byMonth = [...economics.matchAll(/<c r="A[\d]+"><v>(\d+)<\/v><\/c>/g)].map(([, month]) => Number(month));
  assert.deepEqual(byMonth, Array.from({ length: 37 }, (_, month) => month));
});

test('проведённый пилот содержит кликабельные ссылки на карточку и публикацию', () => {
  const idea = ideas.find(item => item.implementation?.status === 'pilot');
  const files = readWorkbook(buildFinancialModelXlsx(idea, estimate(idea, salaries)));
  const rels = files.get('xl/worksheets/_rels/sheet1.xml.rels');
  assert.ok(files.get(sheet(1)).includes('Проведённый пилот'));
  assert.ok(files.get(sheet(1)).includes('Расчёт описывает запуск похожего проекта'));
  assert.ok(rels.includes(`https://bankml.ru/projects/${idea.id}/`));
  assert.ok(rels.includes(new URL(idea.implementation.sourceUrl).href.replaceAll('&', '&amp;')));
  assert.equal((rels.match(/TargetMode="External"/g) || []).length, 2);
});

test('выгрузка прототипа различает оценку времени и рассчитанный денежный эффект', () => {
  const idea = ideas.find(item => item.id === 'client-knowledge-assistant');
  const summary = readWorkbook(buildFinancialModelXlsx(idea, estimate(idea, salaries))).get(sheet(1));
  assert.equal(numericValueAfterLabel(summary, 'Обращений в месяц'), 50_000);
  assert.match(summary, /Денежный эффект ещё не оценён/u);

  const cash = estimate(idea, salaries, { effectMode: 'cash', quickCashBasis: 'overtime', realizationRate: 0.25 });
  const calculated = readWorkbook(buildFinancialModelXlsx(idea, cash)).get(sheet(1));
  assert.equal(numericValueAfterLabel(calculated, 'Денежный эффект за год работы, ₽'), 10_237_500);
  assert.equal(numericValueAfterLabel(calculated, 'NPV за 36 месяцев, ₽'), -4_948_786);
  assert.equal(numericValueAfterLabel(calculated, 'Окупаемость от старта, мес.'), 45);
  assert.doesNotMatch(calculated, /Денежный эффект ещё не оценён/u);
});

test('строки остаются текстом, а ссылки и имена листов проверяются', () => {
  const files = readWorkbook(buildXlsx([{ name: 'Проверка', rows: [[
    '=HYPERLINK("https://example.com")', '<&', '\u0001_x0041_', false,
    { text: 'Текст ссылки', url: 'javascript:alert(1)' }
  ]] }]));
  const output = files.get(sheet(1));
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.match(output, /t="inlineStr"[^<]*<is><t[^>]*>=HYPERLINK/);
  assert.ok(!output.includes('<f>'));
  assert.ok(output.includes('&lt;&amp;'));
  assert.ok(output.includes('_x005F_x0041_'));
  assert.ok(!output.includes('\u0001'));
  assert.ok(output.includes('t="b"><v>0</v>'));
  assert.ok(!files.has('xl/worksheets/_rels/sheet1.xml.rels'));
  assert.throws(() => buildXlsx([{ name: 'A', rows: [] }, { name: 'a', rows: [] }]), /duplicate/);
});
