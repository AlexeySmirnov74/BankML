import { laborComparisons, measurementUnits, projectComparison } from '../assets/discovery-comparison.js';
import { pilotTargets } from '../assets/discovery-pilot-targets.js';
import { discoveryPublished } from '../assets/discovery-published.js';
import { projectDiscovery } from '../assets/discovery.js';

const nonempty = value => typeof value === 'string' && value.trim().length > 0;

function requireComparison(condition, detail) {
  if (!condition) throw new Error(`Discovery comparison: ${detail}`);
}

export function validateComparisonMeasurement(row, context) {
  const { unit, before, after, threshold } = row;
  requireComparison(measurementUnits.includes(unit), `${context}: unknown measurement unit`);
  const valid = value => unit === 'text' ? nonempty(value) :
    Number.isFinite(value) && (unit === 'rubles' || value >= 0) && (unit !== 'percent' || value <= 100);
  requireComparison(valid(after), `${context}: invalid target or observed value`);
  requireComparison(before === undefined || valid(before), `${context}: incompatible baseline`);
  if (threshold !== undefined) {
    requireComparison(unit !== 'text' && before === undefined && ['min', 'max'].includes(threshold), `${context}: invalid bound`);
  }
}

export function validateDiscoveryComparisons(ideas, contracts) {
  const byId = new Map(ideas.map(idea => [idea.id, idea]));
  for (const [id, publication] of Object.entries(discoveryPublished)) {
    requireComparison(byId.get(id)?.implementation, `${id}: publication without a bank case`);
    const url = URL.canParse(publication.url) ? new URL(publication.url) : null;
    requireComparison(url?.protocol === 'https:' && !url.username && !url.password &&
      (url.pathname !== '/' || url.search || url.hash), `${id}: missing direct publication link`);
    const { measurement } = publication;
    requireComparison(measurement && [publication.label, publication.text, publication.context,
      measurement.label, measurement.denominator, measurement.period].every(nonempty), `${id}: missing publication context`);
    validateComparisonMeasurement(measurement, id);
  }

  for (const [id, plan] of Object.entries(pilotTargets)) {
    requireComparison(byId.has(id), `${id}: pilot without a project`);
    requireComparison(plan.rows.length > 0 && plan.rows.length <= 2, `${id}: invalid number of pilot targets`);
    const metrics = new Set(plan.rows.map(row => row.metric));
    requireComparison(metrics.size === plan.rows.length, `${id}: duplicate pilot target`);
    for (const row of plan.rows) {
      requireComparison(nonempty(row.metric) && nonempty(row.basis), `${id}: missing pilot metric or basis`);
      validateComparisonMeasurement(row, `${id} / ${row.metric}`);
    }
  }

  for (const [id, labor] of Object.entries(laborComparisons)) {
    const idea = byId.get(id);
    requireComparison(idea?.workload.unit === labor.unit && idea.workload.kind !== 'audio' && idea.economics,
      `${id}: calculator volume must match the measured unit of work`);
  }

  for (const idea of ideas) {
    const discovery = projectDiscovery(idea, contracts[idea.id]);
    const { pairs, targets, checks } = projectComparison(idea, discovery);
    const metrics = new Map(discovery.metrics.map(metric => [metric.name, metric]));
    const displayed = [...pairs, ...targets].map(row => row.metric).concat(checks.map(metric => metric.name));
    requireComparison(discovery.primary && displayed.length > 0 && checks.length <= 3,
      `${idea.id}: overview lacks a usable measurement`);
    for (const name of displayed) {
      const metric = metrics.get(name);
      requireComparison(nonempty(metric?.measure) && nonempty(metric?.source), `${idea.id}: missing measurement method for ${name}`);
    }
    if (discovery.overviewMetrics) {
      requireComparison(new Set(discovery.overviewMetrics).size === discovery.overviewMetrics.length &&
        discovery.overviewMetrics.every(name => metrics.has(name)), `${idea.id}: unknown or repeated overview metric`);
    }
    const labor = laborComparisons[idea.id];
    if (labor) requireComparison(metrics.has(labor.metric), `${idea.id}: missing labor measurement method`);
    for (const row of discovery.pilot?.rows ?? []) {
      requireComparison(displayed.includes(row.metric), `${idea.id}: pilot target missing from overview`);
    }
  }
}
