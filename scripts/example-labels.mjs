const locations = {
  'Демо-Берег': 'Прибрежный район',
  'Демо-Квартал': 'Северный квартал',
  'Демо-Север': 'Северный район',
  'Демо-город': 'Городской округ',
  'Демо-миллионник': 'Город свыше 1 млн жителей',
  'Демо-периферия': 'Окраина города',
  'Демо-центр': 'Деловой центр'
};

function exampleText(value) {
  return value
    .replace(/(?<=[\p{L}\p{N}][_.-])demo(?=[_.-][\p{L}\p{N}])/giu, '26')
    .replace(/(?<![\p{L}\p{N}])demo(?![\p{L}\p{N}])/giu, token => token === 'demo' ? 'case' : 'REF')
    .replace(/Демо-[\p{L}\p{N}]+/gu, name => locations[name] || name.slice(5))
    .replace(/(?<![\p{L}\p{N}])Демо(?![\p{L}\p{N}])/gu, 'Меридиан');
}

export function normalizeExampleLabels(record, exclusions = []) {
  for (const [key, value] of Object.entries(record)) {
    if (exclusions.includes(key)) continue;
    if (typeof value === 'string') record[key] = exampleText(value);
    else if (value && typeof value === 'object') normalizeExampleLabels(value);
  }
}
