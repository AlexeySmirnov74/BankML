// Public URLs stay stable when catalog entries are added or reordered.
const records = [
  ['Абсолют Банк', 'absolut-bank'],
  ['Автоторгбанк', 'avtotorgbank'],
  ['Азиатско-Тихоокеанский Банк', 'atb'],
  ['Ак Барс Банк', 'ak-bars-bank'],
  ['Акибанк', 'akibank'],
  ['Аксонбанк', 'aksonbank'],
  ['Алмазэргиэнбанк', 'almazergienbank'],
  ['Альфа-Банк', 'alfa-bank'],
  ['Балтинвестбанк', 'baltinvestbank'],
  ['Банк «Бланк»', 'blank'],
  ['Банк «Возрождение»', 'vozrozhdenie'],
  ['Банк «Восточный»', 'vostochny'],
  ['Банк «Кубань Кредит»', 'kuban-kredit'],
  ['Банк «Левобережный»', 'levoberezhny'],
  ['Банк «Оранжевый»', 'orange-bank'],
  ['Банк «Открытие»', 'otkritie'],
  ['Банк «Пойдём!»', 'poidem'],
  ['Банк «РОССИЯ»', 'rossiya'],
  ['Банк «Санкт-Петербург»', 'bank-saint-petersburg'],
  ['Банк «Хлынов»', 'hlynov'],
  ['Банк «Центр-инвест»', 'center-invest'],
  ['Банк Авангард', 'avangard'],
  ['Банк Веста', 'vesta'],
  ['Банк ДОМ.РФ', 'dom-rf'],
  ['Банк Москвы', 'bank-moscow'],
  ['Банк Русский Стандарт', 'russian-standard'],
  ['Банк Синара', 'sinara'],
  ['Банк ФИНАМ', 'finam'],
  ['Бинбанк', 'binbank'],
  ['БыстроБанк', 'bystrobank'],
  ['ВБ Банк', 'wb-bank'],
  ['ВБРР', 'vbrr'],
  ['ВТБ', 'vtb'],
  ['Газпромбанк', 'gazprombank'],
  ['Генбанк', 'genbank'],
  ['ДельтаКредит', 'deltacredit'],
  ['Инвестторгбанк', 'investtorgbank'],
  ['Инго Банк', 'ingo-bank'],
  ['Кредит Европа Банк', 'credit-europe-bank'],
  ['Кредит Урал Банк', 'credit-ural-bank'],
  ['Локо-Банк', 'loko-bank'],
  ['Металлинвестбанк', 'metallinvestbank'],
  ['Меткомбанк (Череповец)', 'metkombank-cherepovets'],
  ['МКБ', 'mkb'],
  ['Модульбанк', 'modulbank'],
  ['Московский Индустриальный Банк', 'moscow-industrial-bank'],
  ['МС Банк Рус', 'mc-bank-rus'],
  ['МТС Банк', 'mts-bank'],
  ['НОВИКОМ', 'novikom'],
  ['НОМОС-БАНК', 'nomos-bank'],
  ['ОТП Банк', 'otp-bank'],
  ['Почта Банк', 'pochta-bank'],
  ['Пробизнесбанк', 'probusinessbank'],
  ['Промсельхозбанк', 'promselhozbank'],
  ['ПСБ', 'psb'],
  ['Райффайзенбанк (Россия)', 'raiffeisenbank'],
  ['РГС Банк', 'rgs-bank'],
  ['Ренессанс Банк', 'renessans-bank'],
  ['Рокетбанк', 'rocketbank'],
  ['Росбанк', 'rosbank'],
  ['Россельхозбанк', 'rosselkhozbank'],
  ['Русфинанс Банк', 'rusfinance-bank'],
  ['Сбербанк', 'sberbank'],
  ['Связь-Банк', 'svyaz-bank'],
  ['СДМ-Банк', 'sdm-bank'],
  ['СЕВЕРГАЗБАНК', 'severgazbank'],
  ['Совкомбанк', 'sovcombank'],
  ['Солид Банк', 'solid-bank'],
  ['Т-Банк', 't-bank'],
  ['ТКБ Банк', 'tkb-bank'],
  ['Точка Банк', 'tochka-bank'],
  ['Трансстройбанк', 'transstroybank'],
  ['УБРиР', 'ubrir'],
  ['Уралсиб', 'uralsib'],
  ['Хоум Банк', 'home-bank'],
  ['Энергобанк', 'energobank'],
  ['ЮниКредит Банк', 'unicredit-bank'],
  ['Яндекс Банк', 'yandex-bank'],
  ['Ozon Банк', 'ozon-bank'],
  ['SBI Банк', 'sbi-bank'],
];

const slugByBank = new Map(records);
const bankBySlug = new Map(records.map(([bank, slug]) => [slug, bank]));
if (records.length !== slugByBank.size || records.length !== bankBySlug.size ||
    records.some(([bank, slug]) => bank.trim() !== bank || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
  throw new Error('Invalid bank directory names or slugs');
}

const aliases = new Map([['Банк Уралсиб', 'Уралсиб']]);
for (const [alias, bank] of aliases) {
  if (slugByBank.has(alias) || !slugByBank.has(bank)) {
    throw new Error(`Invalid bank directory alias: ${alias}`);
  }
}

export function bankFromSlug(slug) {
  return bankBySlug.get(slug) ?? null;
}

export function bankSlug(bank) {
  return slugByBank.get(aliases.get(bank) ?? bank) ?? null;
}

export function bankPagePath(bank) {
  const slug = bankSlug(bank);
  return slug ? `/banks/${slug}/` : null;
}

export function validateBankDirectory(banks) {
  const unknown = banks.filter(bank => !slugByBank.has(bank));
  if (unknown.length) throw new Error(`Bank directory needs canonical names and slugs for: ${unknown.join(', ')}`);
}

function chronology({ implementation }) {
  return implementation.publishedAt ||
    (implementation.conference?.year ? `${implementation.conference.year}-00-00` : '');
}

export function casesByBank(ideas, bank) {
  const name = aliases.get(bank) ?? bank;
  if (!slugByBank.has(name)) return [];
  return ideas.filter(idea => idea.implementation?.bank === name).sort((a, b) =>
    chronology(b).localeCompare(chronology(a)) || a.title.localeCompare(b.title, 'ru') || a.id.localeCompare(b.id)
  );
}
