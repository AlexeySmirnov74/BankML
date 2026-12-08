import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROW_LIMIT = 5;

const artifactAliases = new Map([
  ["source-content", "example-content"],
  ["exception-cases", "exception-fixtures"],
]);

const compactNamespaces = new Map([
  ["document", "doc"],
  ["organization", "org"],
  ["application", "app"],
  ["snapshot", "src"],
  ["draft", "out"],
  ["evidence", "src"],
  ["approval", "rev"],
  ["control", "ctl"],
  ["handoff", "pub"],
  ["input", "trace"],
  ["account_or_invoice", "record"],
]);

const legacyNamespaces = new Map([
  ["q", "query"],
  ["self", "selfie"],
  ["id", "doc"],
  ["audio", "audio"],
  ["pay", "payment"],
  ["atb-app", "app"],
  ["dos", "case"],
  ["login", "session"],
  ["img", "image"],
]);

const sensitiveField = /^(?:(?:.*_)?(?:surname|given_name|full_name|address|birth_date|birth_year|email|phone|phone_number|passport_series_and_number|passport_image|passport_photo_ref|customer_photo)|name|surname_from_image|account|card|(?:recipient|debit|credit)_account|payer_card|tax_id|inn|snils)$/iu;
const privateValue = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:^|\D)(?:\d[ -]?){12,19}(?:\D|$)|(?:^|\D)(?:\+7|8)[ -]?\(?\d{3}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}(?:\D|$)|(?:^|\D)\d{4}[ -]\d{6}(?:\D|$)/iu;
const legacyMarker = /(?<![\p{L}\p{N}])(?:demo|демо|synthetic)(?![\p{L}\p{N}])|демонстраци|демонстрационн|синтетическ|учебн|вымышленн/iu;
const legacyTraining = /^(?:Обучение в этом демо|В демонстрации обучение) не выполнялось\.?$/iu;
const englishKey = /^[a-z][a-z0-9_]*$/u;
const idKey = /(?:^|_)id$/u;
const shortId = /^[a-z0-9][a-z0-9_.\/-]{0,31}$/u;
const identifierToken = /^[\p{L}\d][\p{L}\d_.-]*$/u;
const identifierTokens = /[\p{L}\d][\p{L}\d_-]*/gu;
const caseOrDocument = /^(?:[a-z0-9]+[-_])*?(case|doc)[-_](?:[a-z0-9]+[-_])*\d+$/iu;
const legacyRecord = /^(?:(?<short>q|self|id|audio|pay)-26-\d+|(?<numbered>atb-app|dos|login)-\d+|(?<image>img)-\d{6}-[a-z0-9]+-\d{2})(?:[-_](?<version>v\d+))?$/iu;

function projectArtifactColumns(legacyArtifact, artifact) {
  const legacyKeys = new Set(legacyArtifact.columns.map(({ key }) => key));
  // The field naming migration retained order when old Cyrillic keys were renamed.
  const sameLayout = legacyArtifact.columns.length === artifact.columns.length
    && artifact.columns.every(({ key }, index) => {
      const oldKey = legacyArtifact.columns[index].key;
      return oldKey === key || (!englishKey.test(oldKey) && !legacyKeys.has(key));
    });

  return artifact.columns.flatMap(({ key, type }, index) => {
    const sourceKey = legacyKeys.has(key) ? key : sameLayout ? legacyArtifact.columns[index].key : undefined;
    return sourceKey && !sensitiveField.test(key) ? [{ key, type, sourceKey }] : [];
  });
}

function identifierNamespace(key, value) {
  const legacy = legacyIdentity(value);
  if (legacy?.priority === 3) return legacy;
  if (key === "id") return { namespace: "id", priority: 1 };
  if (key === "customer") return { namespace: "customer", priority: 1 };
  const match = /^(.*)_(id|ref)$/u.exec(key)
    ?? /^(client|customer|account|phone_number)_(key|token)$/u.exec(key);
  if (match) {
    const [, stem, suffix] = match;
    return { namespace: compactNamespaces.get(stem) ?? stem, priority: suffix === "ref" ? 0 : 2 };
  }
  return legacy;
}

function legacyIdentity(value) {
  const casePrefix = caseOrDocument.exec(value)?.[1]?.toLowerCase();
  if (casePrefix) return { namespace: casePrefix, priority: 3 };
  const { short, numbered, image } = legacyRecord.exec(value)?.groups ?? {};
  const prefix = (short ?? numbered ?? image)?.toLowerCase();
  return prefix && { namespace: legacyNamespaces.get(prefix), priority: 0 };
}

function valueMatchesType(value, type) {
  if (value === undefined) return false;
  const valueType = value === null ? "null" : typeof value;
  return type.split(/\s*\|\s*/u).includes(valueType)
    && ["null", "string", "boolean", "number"].includes(valueType)
    && (valueType !== "number" || Number.isFinite(value));
}

function collectCompactIds(artifacts) {
  const identities = new Map();
  const versions = new Map();
  function remember(value, identity) {
    if (!identity) return;
    const key = value.toLowerCase();
    const version = legacyRecord.exec(key)?.groups.version;
    if (version) {
      const base = key.slice(0, -version.length - 1);
      versions.set(key, { base, version });
      remember(base, identity);
      return;
    }
    const previous = identities.get(key);
    if (!previous || identity.priority > previous.priority) {
      identities.set(key, identity);
    }
  }

  for (const { columns, rows } of artifacts) {
    for (const row of rows) {
      for (const { key, sourceKey } of columns) {
        const value = row?.[sourceKey];
        if (typeof value !== "string" || !value.trim()) continue;
        if (idKey.test(key) || (identifierToken.test(value) && /\d/u.test(value))) {
          remember(value, identifierNamespace(key, value));
        }
        for (const token of value.match(identifierTokens) ?? []) {
          if (token !== value) remember(token, legacyIdentity(token));
        }
      }
    }
  }
  const counts = new Map();
  const compact = new Map([...identities].map(([value, identity]) => {
    const namespace = identity.namespace.slice(0, 27);
    const index = (counts.get(namespace) ?? 0) + 1;
    counts.set(namespace, index);
    return [value, `${namespace}_${index}`];
  }));
  for (const [value, { base, version }] of versions) {
    compact.set(value, `${compact.get(base)}_${version}`);
  }
  return compact;
}

function projectValue(row, { key, sourceKey, type }, compactIds, projectId) {
  const value = row?.[sourceKey];
  if (!valueMatchesType(value, type)) return undefined;
  if (typeof value !== "string") return value;
  if (key === "training" && legacyTraining.test(value.trim())) {
    return "Использована сохранённая версия модели";
  }
  const identifier = identifierNamespace(key, value) && compactIds.get(value.toLowerCase());
  const compact = identifier || value.replace(identifierTokens, token => {
    return /\p{L}/u.test(token) ? compactIds.get(token.toLowerCase()) ?? token : token;
  });
  if (!compact.trim() || legacyMarker.test(compact) || privateValue.test(compact)) return undefined;
  if (idKey.test(key) && !shortId.test(compact)) return undefined;
  if (key === "series" && /^\d{2}\s+\d{2}$/u.test(compact)) return undefined;
  if (/https?:\/\/|\\/iu.test(compact) || compact.toLowerCase().includes(projectId)) return undefined;
  if (/^(?:.*_)?(?:date|time|at)$/u.test(key)
    && !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/u.test(compact)) {
    return undefined;
  }
  return compact;
}

export function createProjectExampleSource(legacyDemos, contracts) {
  const projects = new Map();
  for (const legacy of legacyDemos) {
    const contract = Object.hasOwn(contracts, legacy.id) ? contracts[legacy.id] : undefined;
    if (!contract) continue;
    const legacyArtifacts = new Map(legacy.artifacts.map(artifact => [artifact.id, artifact]));
    const artifacts = contract.artifacts.flatMap(artifact => {
      const source = legacyArtifacts.get(artifact.id) ?? legacyArtifacts.get(artifactAliases.get(artifact.id));
      if (!source || artifact.kind !== source.kind || !source.rows?.length) return [];
      const columns = projectArtifactColumns(source, artifact);
      return [{ id: artifact.id, columns, rows: source.rows.slice(0, ROW_LIMIT) }];
    });
    const compactIds = collectCompactIds(artifacts);
    const mapped = new Map(artifacts.map(({ id, columns, rows }) => {
      const mappedRows = Array.from({ length: ROW_LIMIT }, (_, index) => {
        const values = columns.flatMap(column => {
          const value = projectValue(rows[index], column, compactIds, legacy.id);
          return value === undefined ? [] : [[column.key, value]];
        });
        return Object.fromEntries(values);
      });
      return [id, { rows: mappedRows }];
    }));
    if (mapped.size) projects.set(legacy.id, mapped);
  }
  return projects;
}

export async function readProjectExampleSource(legacyPath, contracts) {
  const legacyDemos = JSON.parse(await readFile(legacyPath, "utf8"));
  if (!Array.isArray(legacyDemos)) throw new TypeError("Expected an array of previous project examples");
  return createProjectExampleSource(legacyDemos, contracts);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [legacyPath, outputPath] = process.argv.slice(2);
  if (!legacyPath || !outputPath || resolve(legacyPath) === resolve(outputPath)) {
    throw new Error("Usage: node scripts/project-example-source.mjs <legacy.json> <output.json>");
  }
  const contracts = JSON.parse(await readFile(new URL("../data/project-contracts.json", import.meta.url), "utf8"));
  const projects = await readProjectExampleSource(legacyPath, contracts);
  const lines = [...projects].map(([id, artifacts]) => {
    const records = Object.fromEntries([...artifacts].map(([artifact, record]) => [artifact, record.rows]));
    return `  ${JSON.stringify(id)}: ${JSON.stringify(records)}`;
  });
  await writeFile(outputPath, `{\n${lines.join(",\n")}\n}\n`);
}
