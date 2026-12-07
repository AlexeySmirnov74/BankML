// SpreadsheetML packaged as an uncompressed ZIP for browser downloads.
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRels = 'http://schemas.openxmlformats.org/package/2006/relationships';
const spreadsheetType = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const encoder = new TextEncoder();
const zipDate = 33; // 1980-01-01, the first date supported by ZIP.

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(entries) {
  const contents = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const [path, content] of entries) {
    const name = encoder.encode(path);
    const data = encoder.encode(content);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(12, zipDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    contents.push(new Uint8Array(local.buffer), name, data);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(14, zipDate, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, data.length, true);
    central.setUint32(24, data.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    directory.push(new Uint8Array(central.buffer), name);
    offset += 30 + name.length + data.length;
    directorySize += 46 + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  const bytes = new Uint8Array(offset + directorySize + end.byteLength);
  let cursor = 0;
  for (const part of [...contents, ...directory, new Uint8Array(end.buffer)]) {
    bytes.set(part, cursor);
    cursor += part.length;
  }
  return bytes;
}

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const escapeXml = value => String(value).replace(/[&<>"']/g, char => entities[char]);
const sheetText = value => escapeXml(String(value)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ' ')
  .slice(0, 32767)
  // Excel decodes tokens such as _x0041_ in ordinary text cells.
  .replace(/_(?=x[\da-f]{4}_)/gi, '_x005F_'));

function columnName(index) {
  let name = '';
  for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
    name = String.fromCharCode(65 + (number - 1) % 26) + name;
  }
  return name;
}

function httpsUrl(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return '';
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
}

function sheetParts({ rows, widths = [] }) {
  const links = [];
  const body = rows.map((row, rowIndex) => {
    const cells = row.map((cell, columnIndex) => {
      if (cell == null || cell === '') return '';
      const ref = columnName(columnIndex) + (rowIndex + 1);
      if (typeof cell === 'number' && Number.isFinite(cell)) return `<c r="${ref}"><v>${cell}</v></c>`;
      if (typeof cell === 'boolean') return `<c r="${ref}" t="b"><v>${Number(cell)}</v></c>`;
      const link = typeof cell === 'object' && typeof cell.text === 'string';
      const target = link ? httpsUrl(cell.url) : '';
      if (target) links.push({ ref, target });
      return `<c r="${ref}" s="${target ? 2 : 1}" t="inlineStr"><is><t xml:space="preserve">${sheetText(link ? cell.text : cell)}</t></is></c>`;
    }).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  const columns = widths.map((width, index) => {
    if (!Number.isFinite(width) || width <= 0 || width > 255) throw new RangeError('Invalid spreadsheet column width');
    return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
  }).join('');
  const hyperlinks = links.map(({ ref }, index) => `<hyperlink ref="${ref}" r:id="rId${index + 1}"/>`).join('');
  return {
    sheet: `${xml}<worksheet xmlns="${spreadsheet}" xmlns:r="${officeRels}">${columns ? `<cols>${columns}</cols>` : ''}<sheetData>${body}</sheetData>${hyperlinks ? `<hyperlinks>${hyperlinks}</hyperlinks>` : ''}</worksheet>`,
    links: links.length ? relationships(links.map(({ target }) => ['hyperlink', target, true])) : ''
  };
}

function relationships(items) {
  const entries = items.map(([type, target, external], index) =>
    `<Relationship Id="rId${index + 1}" Type="${officeRels}/${type}" Target="${escapeXml(target)}"${external ? ' TargetMode="External"' : ''}/>`
  ).join('');
  return `${xml}<Relationships xmlns="${packageRels}">${entries}</Relationships>`;
}

function contentsXml(numberOfSheets) {
  const sheets = Array.from({ length: numberOfSheets }, (_, index) =>
    `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="${spreadsheetType}.worksheet+xml"/>`).join('');
  return `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="${spreadsheetType}.sheet.main+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="${spreadsheetType}.styles+xml"/>
    ${sheets}
  </Types>`;
}

const styles = `${xml}<styleSheet xmlns="${spreadsheet}">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><u/><sz val="11"/><color rgb="FF2459BD"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

// Each sheet has a name, rows of scalar or explicit link cells, and optional column widths.
export function buildXlsx(sheets) {
  if (!sheets.length) throw new RangeError('Spreadsheet requires at least one sheet');
  const usedNames = new Set();
  const names = sheets.map(({ name }, index) => {
    if (typeof name !== 'string' || name.trim().length === 0 || name.length > 31 ||
      /[\[\]:*?/\\\u0000-\u001F\uFFFE\uFFFF]|^'|'$/.test(name) || usedNames.has(name.toLowerCase())) {
      throw new RangeError('Invalid or duplicate spreadsheet sheet name');
    }
    usedNames.add(name.toLowerCase());
    return `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`;
  }).join('');
  const rels = sheets.map((_, index) => ['worksheet', `worksheets/sheet${index + 1}.xml`]);
  const entries = [
    ['[Content_Types].xml', contentsXml(sheets.length)],
    ['_rels/.rels', relationships([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `${xml}<workbook xmlns="${spreadsheet}" xmlns:r="${officeRels}"><sheets>${names}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', relationships([...rels, ['styles', 'styles.xml']])],
    ['xl/styles.xml', styles]
  ];
  sheets.forEach((definition, index) => {
    const { sheet, links } = sheetParts(definition);
    entries.push([`xl/worksheets/sheet${index + 1}.xml`, sheet]);
    if (links) entries.push([`xl/worksheets/_rels/sheet${index + 1}.xml.rels`, links]);
  });
  return zip(entries);
}
