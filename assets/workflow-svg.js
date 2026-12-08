import { safe } from './demo.js';

const nodeKinds = {
  source: 'Источник',
  storage: 'Хранилище',
  process: 'Обработка',
  review: 'Проверка',
  queue: 'Очередь',
  result: 'Назначение',
  metrics: 'Метрики',
  compute: 'Серверы'
};

const edgeKinds = {
  data: 'Поток данных',
  exception: 'Ручной разбор и возврат',
  telemetry: 'Сбор метрик',
  infrastructure: 'Размещение и ресурсы'
};

const geometry = { card: 246, columnGap: 58, rowGap: 68, left: 66, outer: 26, top: 24, bottom: 52 };
const titleLine = 21;
const bodyLine = 18;
const labelArea = geometry.card - 36;

function glyphWidth(character) {
  if (/[ilI1|.,:; !'`]/u.test(character)) return 0.32;
  if (/[ЖШЩМФЮ@%MW]/u.test(character)) return 0.94;
  if (/[А-ЯЁA-Z0-9]/u.test(character)) return 0.72;
  return 0.61;
}

function wrap(value, width, fontSize) {
  const lines = [];
  let line = '';
  let length = 0;
  const limit = width / fontSize;
  for (const word of String(value).trim().split(/\s+/u)) {
    const wordLength = [...word].reduce((sum, character) => sum + glyphWidth(character), 0);
    if (line && length + glyphWidth(' ') + wordLength > limit) {
      lines.push(line);
      line = '';
      length = 0;
    }
    if (line) {
      line += ' ';
      length += glyphWidth(' ');
    }
    for (const character of word) {
      const characterWidth = glyphWidth(character);
      if (line && length + characterWidth > limit) {
        lines.push(line);
        line = '';
        length = 0;
      }
      line += character;
      length += characterWidth;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function measure(node) {
  const title = wrap(node.title, labelArea, 16);
  const lines = (node.lines ?? []).flatMap(line => wrap(line, labelArea, 13));
  const height = 49 + title.length * titleLine + lines.length * bodyLine + (lines.length ? 6 : 0);
  return { node, title, lines, height, width: geometry.card };
}

function keepInFlow(node, edgeMembers) {
  return !['source', 'queue', 'metrics', 'compute'].includes(node.kind) || edgeMembers.has(node.id);
}

function nodeRanks(flow, edges) {
  const ranks = new Map(flow.map(({ node }) => [node.id, 0]));
  const indegree = new Map(flow.map(({ node }) => [node.id, 0]));
  const children = new Map(flow.map(({ node }) => [node.id, []]));
  for (const { from, to } of edges) {
    children.get(from).push(to);
    indegree.set(to, indegree.get(to) + 1);
  }
  const ready = [...indegree.keys()].filter(id => indegree.get(id) === 0);
  for (let index = 0; index < ready.length; index += 1) {
    const id = ready[index];
    for (const to of children.get(id)) {
      ranks.set(to, Math.max(ranks.get(to), ranks.get(id) + 1));
      indegree.set(to, indegree.get(to) - 1);
      if (indegree.get(to) === 0) ready.push(to);
    }
  }
  return ranks;
}

function layout(graph) {
  const all = graph.nodes.map(measure);
  const data = graph.edges.filter(edge => edge.kind === 'data');
  const edgeMembers = new Set(data.flatMap(edge => [edge.from, edge.to]));
  const core = all.filter(({ node }) => keepInFlow(node, edgeMembers));
  const side = all.filter(({ node }) => !keepInFlow(node, edgeMembers));
  const ranks = nodeRanks(core, data);
  const groups = new Map();
  for (const box of core) {
    const rank = ranks.get(box.node.id);
    if (!groups.has(rank)) groups.set(rank, []);
    groups.get(rank).push(box);
  }
  const separateColumns = Math.min(3, Math.max(1, ...Array.from(groups.values(), group => group.length)));
  const coreWidth = separateColumns * geometry.card + (separateColumns - 1) * geometry.columnGap;
  const sideX = geometry.left + coreWidth + 76;
  const width = side.length ? sideX + geometry.card + 54 : geometry.left + coreWidth + 54;
  const layers = [...groups.keys()].sort((a, b) => a - b).map(rank => groups.get(rank));
  const isConsecutive = (row, next) => separateColumns > 1 && row.length === 1 && next?.length === 1
    && data.some(edge => edge.from === row[0].node.id && edge.to === next[0].node.id);

  let coreBottom = geometry.top;
  let rowIndex = 0;
  for (let index = 0; index < layers.length; index += 1) {
    let layer = layers[index];
    if (isConsecutive(layer, layers[index + 1])) {
      index += 1;
      layer = layer.concat(layers[index]);
    }
    for (let start = 0; start < layer.length; start += separateColumns) {
      const row = layer.slice(start, start + separateColumns);
      const height = Math.max(...row.map(box => box.height));
      const span = row.length * geometry.card + (row.length - 1) * geometry.columnGap;
      row.forEach((box, column) => Object.assign(box, {
        x: geometry.left + (coreWidth - span) / 2 + column * (geometry.card + geometry.columnGap),
        y: coreBottom + (height - box.height) / 2,
        rowTop: coreBottom,
        rowBottom: coreBottom + height,
        rowIndex
      }));
      coreBottom += height + geometry.rowGap;
      rowIndex += 1;
    }
  }

  const positioned = new Map(core.map(box => [box.node.id, box]));
  const adjacent = id => graph.edges.flatMap(edge => edge.from === id ? [edge.to] : edge.to === id ? [edge.from] : []);
  function sideAnchor(id) {
    const connections = adjacent(id);
    const direct = connections.map(nodeId => positioned.get(nodeId)).filter(Boolean);
    const neighbors = direct.length ? direct : connections.flatMap(adjacent).map(nodeId => positioned.get(nodeId)).filter(Boolean);
    const review = neighbors.find(box => box.node.kind === 'review');
    const match = id === 'queue' && review ? review : neighbors[Math.floor(neighbors.length / 2)];
    return match?.y ?? geometry.top;
  }
  side.forEach(box => { box.anchor = sideAnchor(box.node.id); });
  side.sort((a, b) => a.anchor - b.anchor);
  let sideBottom = geometry.top;
  for (const box of side) {
    Object.assign(box, { x: sideX, y: Math.max(sideBottom, box.anchor), side: true });
    sideBottom = box.y + box.height + geometry.outer;
    positioned.set(box.node.id, box);
  }
  return {
    width,
    height: Math.max(coreBottom - geometry.rowGap, sideBottom - geometry.outer) + geometry.bottom,
    positioned,
    sideX
  };
}

function pathFor(edge, from, to, { sideX, width }, index) {
  const centerX = box => box.x + box.width / 2;
  const centerY = box => box.y + box.height / 2;
  const right = box => box.x + box.width;
  const bottom = box => box.y + box.height;
  const offset = (index % 7 - 3) * 7;
  const lane = 12 + index % 6 * 5;

  if (edge.kind === 'data' && to.rowIndex === from.rowIndex && from.x !== to.x) {
    const forward = to.x > from.x;
    const x = forward ? right(from) : from.x;
    const tx = forward ? to.x - 2 : right(to) + 2;
    return `M${x} ${centerY(from) + offset} H${(x + tx) / 2} V${centerY(to) + offset} H${tx}`;
  }
  if (edge.kind === 'data' && to.rowIndex > from.rowIndex) {
    const x = centerX(from) + offset;
    const tx = centerX(to) + offset;
    const y = bottom(from);
    if (to.rowIndex === from.rowIndex + 1) {
      return `M${x} ${y} V${from.rowBottom + lane} H${tx} V${to.y - 2}`;
    }
    const bus = 9 + index % 7 * 7;
    return `M${x} ${y} V${from.rowBottom + lane} H${bus} V${to.rowTop - lane} H${tx} V${to.y - 2}`;
  }
  if (from.side && to.side) {
    const bus = width - lane;
    return `M${right(from)} ${centerY(from) + offset} H${bus} V${centerY(to) + offset} H${right(to) + 2}`;
  }
  if (from.side || to.side) {
    const left = from.side ? to : from;
    const right = from.side ? from : to;
    const ascending = right.y < left.y;
    const y = ascending ? left.y : bottom(left);
    const corridor = ascending ? left.rowTop - lane / 2 : left.rowBottom + lane;
    const rightY = centerY(right) + offset;
    const port = centerX(left) + offset;
    const bus = sideX - lane - 13;
    if (from.side) {
      const endpoint = y + (ascending ? -2 : 2);
      return `M${right.x} ${rightY} H${bus} V${corridor} H${port} V${endpoint}`;
    }
    return `M${port} ${y} V${corridor} H${bus} V${rightY} H${right.x - 2}`;
  }
  const ascending = to.rowIndex < from.rowIndex;
  const x = centerX(from) + offset;
  const tx = centerX(to) + offset;
  const y = ascending ? from.y : bottom(from);
  const ty = ascending || to.rowIndex === from.rowIndex ? bottom(to) + 2 : to.y - 2;
  const exit = ascending ? from.rowTop - lane / 2 : from.rowBottom + lane;
  const entry = ascending || to.rowIndex === from.rowIndex ? to.rowBottom + lane : to.rowTop - lane / 2;
  const bus = sideX < width ? sideX - lane - 13 : width - lane;
  return `M${x} ${y} V${exit} H${bus} V${entry} H${tx} V${ty}`;
}

const svgStyles = `
.workflow-svg { font-family: var(--font, 'Segoe UI', Arial, sans-serif); }
.workflow-background { fill: var(--paper, #f3f6fa); }
.workflow-node rect { fill: var(--sheet, #fff); stroke: var(--line, #ced7e4); stroke-width: 1.5; }
.workflow-node-tag { font-size: 11px; font-weight: 750; letter-spacing: .35px; fill: var(--workflow-accent); }
.workflow-node-title { font-size: 16px; font-weight: 700; fill: var(--ink, #12243b); }
.workflow-node-text { font-size: 13px; fill: var(--muted, #52647a); }
.workflow-node-stripe { fill: var(--workflow-accent); }
.workflow-edge-swatch, .workflow-edge { stroke: var(--workflow-accent); stroke-width: 1.65; fill: none; }
.workflow-legend-text { fill: var(--muted, #52647a); font-size: 12px; }
.workflow-arrow { fill: var(--workflow-accent); }
.workflow-svg a { cursor: pointer; text-decoration: none; }
.workflow-svg a:is(:hover, :focus-visible) rect, .workflow-svg a[aria-current] rect { stroke: var(--workflow-accent); stroke-width: 3; }
.workflow-svg a:focus-visible { outline: none; }
[data-node-kind=source], [data-node-kind=storage], [data-edge-kind=data] { --workflow-accent: var(--blue-dark, #2153ac); }
[data-node-kind=process], [data-node-kind=compute], [data-edge-kind=infrastructure] { --workflow-accent: var(--muted, #52647a); }
[data-node-kind=queue], [data-node-kind=review], [data-edge-kind=exception] { --workflow-accent: var(--amber, #9a5917); }
[data-node-kind=result], [data-node-kind=metrics], [data-edge-kind=telemetry] { --workflow-accent: var(--teal, #087f77); }
[data-edge-kind=exception] > .workflow-edge, .workflow-legend [data-edge-kind=exception] .workflow-edge-swatch { stroke-dasharray: 6 4; }
[data-edge-kind=telemetry] > .workflow-edge, .workflow-legend [data-edge-kind=telemetry] .workflow-edge-swatch { stroke-dasharray: 2 4; stroke-linecap: round; }
[data-edge-kind=infrastructure] > .workflow-edge, .workflow-legend [data-edge-kind=infrastructure] .workflow-edge-swatch { stroke-dasharray: 9 4 2 4; }
`;

function textRows(lines, x, y, lineHeight, css) {
  if (!lines.length) return '';
  return `<text class="${css}">${lines.map((line, index) => `<tspan x="${x}" y="${y + index * lineHeight}">${safe(line)}</tspan>`).join('')}</text>`;
}

const detailId = node => `workflow-node-${node.id}`;

function drawNode(box, standalone) {
  const { node, title, lines, x, y, width, height } = box;
  const textX = x + 17;
  const label = nodeKinds[node.kind];
  const attrs = `class="workflow-node" data-node-kind="${node.kind}"`;
  const markup = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="12"/>
    <path class="workflow-node-stripe" d="M${x + 3} ${y + 23}h3v${height - 46}h-3z"/>
    ${textRows([label], textX, y + 24, 0, 'workflow-node-tag')}
    ${textRows(title, textX, y + 47, titleLine, 'workflow-node-title')}
    ${textRows(lines, textX, y + 45 + title.length * titleLine, bodyLine, 'workflow-node-text')}`;
  if (standalone) {
    const description = [...(node.lines ?? []), ...(node.details ?? []).map(({ label: term, text }) => `${term}. ${text}`)].join('\n');
    return `<g ${attrs}><title>${safe(node.title)}</title><desc>${safe(description)}</desc>${markup}</g>`;
  }
  const id = safe(detailId(node));
  return `<a ${attrs} href="#${id}" data-workflow-node="${id}" tabindex="0" aria-label="${safe(`${label}. ${node.title}. Подробнее`)}">${markup}</a>`;
}

function drawEdge(edge, canvas, index) {
  const { from, to, kind, label } = edge;
  const source = canvas.positioned.get(from);
  const target = canvas.positioned.get(to);
  if (!source || !target) return '';
  return `<g data-edge-kind="${kind}"><title>${safe(label || edgeKinds[kind])}</title><path class="workflow-edge" data-workflow-edge="${kind}" data-from="${safe(from)}" data-to="${safe(to)}" d="${pathFor(edge, source, target, canvas, index)}" marker-end="url(#workflow-arrow-${kind})"/></g>`;
}

function downloadLegend(width, y) {
  const columns = width >= 820 ? 4 : width >= 475 ? 2 : 1;
  const columnWidth = (width - 2 * geometry.outer) / columns;
  return `<g class="workflow-legend">${Object.entries(edgeKinds).map(([kind, label], index) => {
    const x = geometry.outer + index % columns * columnWidth;
    const pos = y + Math.floor(index / columns) * 25;
    return `<g data-edge-kind="${kind}"><path class="workflow-edge-swatch" d="M${x} ${pos}h24"/>${textRows([label], x + 32, pos + 4, 0, 'workflow-legend-text')}</g>`;
  }).join('')}</g>`;
}

export function workflowSvg(graph, title, { standalone = false } = {}) {
  const canvas = layout(graph);
  const headline = standalone ? wrap(title, canvas.width - 2 * geometry.outer, 16) : [];
  const headHeight = headline.length ? headline.length * titleLine + geometry.outer : 0;
  const height = canvas.height + headHeight + (standalone ? 115 : 0);
  const dimensions = standalone ? ` width="${canvas.width}" height="${height}"` : ` style="--workflow-width:${canvas.width}px"`;
  const markers = Object.keys(edgeKinds).map(kind => `<marker id="workflow-arrow-${kind}" data-edge-kind="${kind}" viewBox="0 0 9 9" refX="8" refY="4.5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="workflow-arrow" d="M0 0 9 4.5 0 9z"/></marker>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="workflow-svg" viewBox="0 0 ${canvas.width} ${height}"${dimensions} role="${standalone ? 'img' : 'group'}" aria-labelledby="workflow-svg-title" aria-describedby="workflow-svg-desc">
    <title id="workflow-svg-title">${safe(`Схема работы. ${title}`)}</title>
    <desc id="workflow-svg-desc">Стрелки показывают направление данных, проверок и сигналов мониторинга.${standalone ? '' : ' Выберите узел, чтобы открыть подробности.'}</desc>
    <style>${svgStyles}</style><defs>${markers}</defs>
    <rect class="workflow-background" width="${canvas.width}" height="${height}"/>
    ${standalone ? textRows(headline, geometry.outer, 32, titleLine, 'workflow-node-title') : ''}
    <g transform="translate(0 ${headHeight})">${graph.edges.map((edge, index) => drawEdge(edge, canvas, index)).join('')}
    ${graph.nodes.map(node => drawNode(canvas.positioned.get(node.id), standalone)).join('')}</g>
    ${standalone ? downloadLegend(canvas.width, height - 90) : ''}
  </svg>`;
}

function nodeDetails(graph) {
  const nodeTitles = new Map(graph.nodes.map(node => [node.id, node.title]));
  return graph.nodes.map(node => {
    const details = node.details?.length
      ? `<dl>${node.details.map(({ label, text }) => `<div><dt>${safe(label)}</dt><dd>${safe(text)}</dd></div>`).join('')}</dl>`
      : `<p>${safe((node.lines ?? []).join(' · '))}</p>`;
    const outputs = graph.edges.filter(edge => edge.from === node.id).map(edge => {
      const label = edge.label ? ` · ${edge.label}` : '';
      return `<li><span>${safe(edgeKinds[edge.kind])} →</span> ${safe(nodeTitles.get(edge.to) + label)}</li>`;
    }).join('');
    return `<details class="workflow-node-detail" id="${safe(detailId(node))}">
    <summary><span class="workflow-detail-kind" data-node-kind="${node.kind}">${nodeKinds[node.kind]}</span>${safe(node.title)}</summary>
    ${details}${outputs ? `<ul class="workflow-node-outputs">${outputs}</ul>` : ''}</details>`;
  }).join('');
}

export function workflowDiagram(graph, title) {
  return `<div class="workflow-diagram">
    <div class="workflow-toolbar">
      <ul class="workflow-legend" aria-label="Виды связей">${Object.entries(edgeKinds).map(([kind, label]) => `<li data-edge-kind="${kind}">${label}</li>`).join('')}</ul>
      <fieldset class="workflow-size"><legend>Масштаб</legend>
        <label><input type="radio" name="workflow-size" value="readable" checked><span>Обычный</span></label>
        <label><input type="radio" name="workflow-size" value="fit"><span>По ширине</span></label>
        <label><input type="radio" name="workflow-size" value="actual"><span>Крупнее</span></label>
      </fieldset>
    </div>
    <p class="workflow-mobile-hint">Прокрутите схему вбок, чтобы увидеть все узлы.</p>
    <div class="workflow-viewport" data-workflow-canvas tabindex="0" role="region" aria-label="Схема работы с прокруткой">${workflowSvg(graph, title)}</div>
    <section class="workflow-details" aria-labelledby="workflow-details-title">
      <h3 id="workflow-details-title">Подробности узлов</h3>
      <div class="workflow-node-list">${nodeDetails(graph)}</div>
    </section>
  </div>`;
}
