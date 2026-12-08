import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { projectDiscovery } from '../assets/discovery.js';
import { estimate, num } from '../assets/model.js';
import { projectWorkflow } from '../assets/workflow-graph.js';
import { workflowSvg } from '../assets/workflow-svg.js';
import { guideFor } from '../scripts/guide-content.mjs';
import { projectEditorial } from '../scripts/project-editorial.mjs';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const ideas = read('ideas');
const contracts = read('project-contracts');
const salaries = read('salaries');

function makeProject(source, contract) {
  const project = projectEditorial(source, contract);
  return { ...project, guide: guideFor(project, contract) };
}

function reaches(edges, from, to) {
  const upcoming = [from];
  const visited = new Set(upcoming);
  while (upcoming.length) {
    const node = upcoming.pop();
    for (const edge of edges) {
      if (edge.from !== node || visited.has(edge.to)) continue;
      if (edge.to === to) return true;
      visited.add(edge.to);
      upcoming.push(edge.to);
    }
  }
  return false;
}

function workflowSignature(graph, project) {
  const strip = value => String(value ?? '').replaceAll(project.id, '').replaceAll(project.title, '').trim();
  const nodes = graph.nodes.filter(node => node.kind !== 'compute');
  const ids = new Map(nodes.map((node, index) => [node.id, index]));
  return JSON.stringify([
    nodes.map(node => [node.kind, strip(node.title), node.lines.map(strip), node.fields,
      node.details.map(detail => [detail.label, strip(detail.text)])]),
    graph.edges.filter(edge => ids.has(edge.from) && ids.has(edge.to))
      .map(edge => [ids.get(edge.from), ids.get(edge.to), edge.kind, edge.artifact, strip(edge.label)])
  ]);
}

test('Все 1000 схем различаются по содержанию и сохраняют зависимости рабочих данных', () => {
  assert.equal(ideas.length, 1000);
  const signatures = new Map();
  const shapes = new Set();
  for (const source of ideas) {
    const { id } = source;
    const contract = contracts[id];
    const project = makeProject(source, contract);
    const graph = projectWorkflow(project, contract, estimate(project, salaries));
    const nodes = new Map(graph.nodes.map(node => [node.id, node]));
    assert.equal(nodes.size, graph.nodes.length, `${id}: повторяющиеся узлы`);
    for (const kind of ['source', 'storage', 'process', 'review', 'queue', 'result', 'metrics', 'compute']) {
      assert.ok(graph.nodes.some(node => node.kind === kind), `${id}: отсутствует узел ${kind}`);
    }
    for (const node of graph.nodes) {
      assert.match(node.id, /^[a-z][a-z0-9-]*$/, id);
      assert.ok(node.title.trim() && node.details.length, `${id}/${node.id}: пустое описание`);
      assert.ok(node.lines.every(line => typeof line === 'string' && line.trim()), `${id}/${node.id}: пустая строка`);
      assert.ok(node.details.every(detail => detail.label?.trim() && detail.text?.trim()), `${id}/${node.id}: пустые подробности`);
      assert.ok(graph.edges.some(edge => edge.from === node.id || edge.to === node.id), `${id}/${node.id}: узел без связей`);
    }
    for (const edge of graph.edges) {
      assert.ok(nodes.has(edge.from) && nodes.has(edge.to), `${id}: несуществующий конец связи ${edge.from} → ${edge.to}`);
      assert.notEqual(edge.from, edge.to, `${id}: петля`);
    }
    for (const kind of ['data', 'exception', 'telemetry', 'infrastructure']) {
      assert.ok(graph.edges.some(edge => edge.kind === kind), `${id}: отсутствует ${kind}-поток`);
    }

    const stages = new Map(contract.stages.map(stage => [stage.output, stage]));
    const artifacts = new Map(contract.artifacts.map(artifact => [artifact.id, artifact]));
    function checkFields(nodeId, artifactId) {
      const node = nodes.get(nodeId);
      assert.ok(node, `${id}: отсутствует ${nodeId}`);
      assert.deepEqual(node.fields, artifacts.get(artifactId).columns.map(column => column.key), `${id}/${nodeId}: поля не совпадают с контрактом`);
    }
    for (const stage of contract.stages) {
      const consumer = `stage-${stage.output}`;
      checkFields(consumer, stage.output);
      const step = nodes.get(consumer);
      const responsibility = step.details.find(detail => detail.label === 'Ответственный')?.text;
      assert.ok(responsibility && (step.kind === 'review' || responsibility === stage.actor), `${id}/${consumer}: не указан ответственный`);
      const description = new Set(step.details.map(detail => detail.text));
      for (const value of [stage.check, stage.exception]) {
        assert.ok(description.has(value), `${id}/${consumer}: потерялось условие этапа ${value}`);
      }
      for (const input of stage.inputs) {
        const producer = stages.has(input) ? `stage-${input}` : `source-${input}`;
        checkFields(producer, input);
        const flow = graph.edges.filter(edge => edge.kind === 'data' && edge.artifact === input);
        assert.ok(reaches(flow, producer, consumer), `${id}: ${input} не поступает в ${stage.output}`);
      }
    }
    const result = contract.result;
    const output = stages.has(result) ? `stage-${result}` : `source-${result}`;
    checkFields('result', result);
    assert.ok(reaches(graph.edges.filter(edge => edge.kind === 'data' && edge.artifact === result), output, 'result'), `${id}: потерялся выход ${result}`);

    const discovery = projectDiscovery(project, contract);
    const metric = graph.nodes.find(node => node.kind === 'metrics');
    const metricCopy = [metric.title, ...metric.lines, ...metric.details.map(detail => detail.text)].join('\n');
    assert.ok(metricCopy.includes(discovery.primary.name), `${id}: не названа основная метрика`);
    assert.ok(metricCopy.includes(discovery.primary.source), `${id}: не указан источник замера`);
    assert.ok(graph.edges.some(edge => edge.to === metric.id && edge.kind === 'telemetry'), `${id}: не показано происхождение метрики`);

    const svg = workflowSvg(graph, project.title);
    assert.equal([...svg.matchAll(/\bdata-workflow-node(?=[=\s>])/g)].length, graph.nodes.length, `${id}: в SVG пропущены узлы`);
    assert.equal([...svg.matchAll(/\bdata-workflow-edge(?=[=\s>])/g)].length, graph.edges.length, `${id}: в SVG пропущены связи`);

    const signature = workflowSignature(graph, project);
    assert.ok(!signatures.has(signature), `${id} повторяет данные и маршруты схемы ${signatures.get(signature)}`);
    signatures.set(signature, id);
    const indices = new Map(graph.nodes.map((node, index) => [node.id, index]));
    shapes.add(JSON.stringify([graph.nodes.map(node => node.kind), graph.edges.map(edge => [indices.get(edge.from), indices.get(edge.to), edge.kind])]));
  }
  assert.equal(signatures.size, ideas.length);
  assert.ok(shapes.size > 10, 'Схемы должны отличаться и топологией, а не только названиями');
});

test('Вычислительный контур берётся из настроек проекта, структура данных сохраняется', () => {
  const id = 'client-knowledge-assistant';
  const contract = contracts[id];
  const project = makeProject(ideas.find(idea => idea.id === id), contract);
  const scenarioA = estimate(project, salaries, { environment: 'onprem', monthly: 50000 });
  const scenarioB = estimate(project, salaries, { environment: 'cloud', monthly: 375000 });
  const graphA = projectWorkflow(project, contract, scenarioA);
  const graphB = projectWorkflow(project, contract, scenarioB);
  const data = graph => graph.edges.filter(edge => edge.kind === 'data');
  assert.deepEqual(data(graphA), data(graphB));
  const compute = graph => graph.nodes.find(node => node.kind === 'compute');
  assert.notDeepEqual(compute(graphA), compute(graphB));
  assert.match(JSON.stringify(compute(graphB)), /облачн|облак/i);
  assert.ok(compute(graphB).lines.some(line => line.includes(num(scenarioB.settings.monthly))));
});

test('У мобильного OCR разнесены повторная съёмка и синхронизация, эталоны RAG идут в замеры', () => {
  function graph(id) {
    const contract = contracts[id];
    const project = makeProject(ideas.find(idea => idea.id === id), contract);
    return projectWorkflow(project, contract, estimate(project, salaries));
  }

  const ocr = graph('ru-vtb-mobile-identity-ocr');
  for (const [from, to] of [
    ['stage-checks', 'queue-reshoot'], ['queue-reshoot', 'source-files'],
    ['stage-result', 'queue'], ['queue', 'stage-result']
  ]) {
    assert.ok(ocr.edges.some(edge => edge.kind === 'exception' && edge.from === from && edge.to === to), `${from} → ${to}`);
  }

  const rag = graph('client-knowledge-assistant');
  for (const source of ['aux-labelled-cases', 'aux-reference-answers']) {
    const connections = rag.edges.filter(edge => edge.from === source);
    assert.deepEqual(connections.map(({ to, kind }) => [to, kind]), [['metrics', 'telemetry']]);
  }
});
