import type { CheckId, CheckResult, L10n, Lang } from './types';

/** Rule reasons. Kept next to the engine so server (push, PDF) and UI say exactly the same thing. */
const REASONS: Record<string, L10n> = {
  noData: { lv: 'Nav datu', en: 'No data', ru: 'Нет данных' },
  'wind.strong': { lv: 'Stiprs vējš {v} m/s (>{limit})', en: 'Strong wind {v} m/s (>{limit})', ru: 'Сильный ветер {v} м/с (>{limit})' },
  'wind.product': { lv: 'Vējš {v} m/s pārsniedz {product} limitu {limit} m/s', en: 'Wind {v} m/s exceeds {product} limit {limit} m/s', ru: 'Ветер {v} м/с превышает предел {product} {limit} м/с' },
  'wind.calm': { lv: 'Bezvējš {v} m/s – inversijas un neparedzamas noneses risks', en: 'Too calm {v} m/s – inversion / drift risk', ru: 'Штиль {v} м/с — риск инверсии и непредсказуемого сноса' },
  'wind.moderate': { lv: 'Mērens vējš {v} m/s – nonese iespējama', en: 'Moderate wind {v} m/s – drift possible', ru: 'Умеренный ветер {v} м/с — возможен снос' },
  'wind.ok': { lv: 'Lēns vējš {v} m/s', en: 'Gentle wind {v} m/s', ru: 'Слабый ветер {v} м/с' },
  'gust.strong': { lv: 'Brāzmas {v} m/s (>{limit})', en: 'Gusts {v} m/s (>{limit})', ru: 'Порывы {v} м/с (>{limit})' },
  'gust.ok': { lv: 'Brāzmas {v} m/s', en: 'Gusts {v} m/s', ru: 'Порывы {v} м/с' },
  'rain.now': { lv: 'Līst ({v} mm/h)', en: 'Raining now ({v} mm/h)', ru: 'Идёт дождь ({v} мм/ч)' },
  'rain.red': { lv: 'Lietus tuvāko {h} h laikā: {prob} %, {mm} mm', en: 'Rain within {h} h: {prob} %, {mm} mm', ru: 'Дождь в ближайшие {h} ч: {prob} %, {mm} мм' },
  'rain.amber': { lv: 'Lietus iespējams {h} h laikā: {prob} %, {mm} mm', en: 'Rain possible within {h} h: {prob} %, {mm} mm', ru: 'Возможен дождь в ближайшие {h} ч: {prob} %, {mm} мм' },
  'rain.productRed': { lv: '{product} vajag {h} h bez lietus: {prob} %, {mm} mm', en: '{product} needs {h} h rain-free: {prob} %, {mm} mm', ru: '{product} нужно {h} ч без дождя: {prob} %, {mm} мм' },
  'rain.productAmber': { lv: '{product} vajag {h} h bez lietus: {prob} %, {mm} mm', en: '{product} needs {h} h rain-free: {prob} %, {mm} mm', ru: '{product} нужно {h} ч без дождя: {prob} %, {mm} мм' },
  'rain.ok': { lv: 'Sauss tuvākās {h} h ({prob} %)', en: 'Dry for next {h} h ({prob} %)', ru: 'Сухо ближайшие {h} ч ({prob} %)' },
  'temp.low': { lv: 'Par aukstu: {v} °C (<{limit})', en: 'Too cold: {v} °C (<{limit})', ru: 'Слишком холодно: {v} °C (<{limit})' },
  'temp.high': { lv: 'Par karstu: {v} °C (>{limit})', en: 'Too hot: {v} °C (>{limit})', ru: 'Слишком жарко: {v} °C (>{limit})' },
  'temp.productLow': { lv: '{v} °C zem {product} minimuma {limit} °C', en: '{v} °C below {product} minimum {limit} °C', ru: '{v} °C ниже минимума {product} {limit} °C' },
  'temp.productHigh': { lv: '{v} °C virs {product} maksimuma {limit} °C', en: '{v} °C above {product} maximum {limit} °C', ru: '{v} °C выше максимума {product} {limit} °C' },
  'temp.cool': { lv: 'Vēss: {v} °C (optimāli no {limit})', en: 'Cool: {v} °C (optimal from {limit})', ru: 'Прохладно: {v} °C (оптимально от {limit})' },
  'temp.warm': { lv: 'Silts: {v} °C (optimāli līdz {limit})', en: 'Warm: {v} °C (optimal up to {limit})', ru: 'Тепло: {v} °C (оптимально до {limit})' },
  'temp.ok': { lv: 'Temperatūra {v} °C', en: 'Temperature {v} °C', ru: 'Температура {v} °C' },
  'humidity.low': { lv: 'Sauss gaiss {v} % – pilieni iztvaiko', en: 'Dry air {v} % – droplets evaporate', ru: 'Сухой воздух {v} % — капли испаряются' },
  'humidity.ok': { lv: 'Mitrums {v} %', en: 'Humidity {v} %', ru: 'Влажность {v} %' },
  'deltaT.red': { lv: 'Delta T {v} (>{limit}) – strauja iztvaikošana', en: 'Delta T {v} (>{limit}) – rapid evaporation', ru: 'Delta T {v} (>{limit}) — быстрое испарение' },
  'deltaT.high': { lv: 'Delta T {v} (>{limit}) – paaugstināta iztvaikošana', en: 'Delta T {v} (>{limit}) – raised evaporation', ru: 'Delta T {v} (>{limit}) — повышенное испарение' },
  'deltaT.low': { lv: 'Delta T {v} (<{limit}) – pilieni ilgi nežūst, nonese', en: 'Delta T {v} (<{limit}) – droplets stay airborne', ru: 'Delta T {v} (<{limit}) — капли долго не высыхают, снос' },
  'deltaT.ok': { lv: 'Delta T {v}', en: 'Delta T {v}', ru: 'Delta T {v}' },
  'inversion.night': { lv: 'Inversijas risks: nakts, skaidrs, vējš {v} m/s', en: 'Inversion risk: night, clear sky, wind {v} m/s', ru: 'Риск инверсии: ночь, ясно, ветер {v} м/с' },
  'inversion.lowSun': { lv: 'Inversijas risks: saullēkts/saulriets, skaidrs, vējš {v} m/s', en: 'Inversion risk: near sunrise/sunset, clear, wind {v} m/s', ru: 'Риск инверсии: восход/закат, ясно, ветер {v} м/с' },
  'inversion.none': { lv: 'Inversijas risks zems', en: 'Inversion risk low', ru: 'Риск инверсии низкий' },
  'frost.next': { lv: 'Salna tuvāko {h} h laikā (min {v} °C)', en: 'Frost within next {h} h (min {v} °C)', ru: 'Заморозок в ближайшие {h} ч (мин. {v} °C)' },
  'frost.past': { lv: 'Salna pēdējo {h} h laikā (min {v} °C)', en: 'Frost in last {h} h (min {v} °C)', ru: 'Заморозок за последние {h} ч (мин. {v} °C)' },
  'frost.none': { lv: 'Salnas nav (±{h} h)', en: 'No frost (±{h} h)', ru: 'Заморозков нет (±{h} ч)' },
  'dew.wet': { lv: 'Rasa / mitras lapas (rasas punkts {dp} °C)', en: 'Dew / wet leaves (dew point {dp} °C)', ru: 'Роса / мокрые листья (точка росы {dp} °C)' },
  'dew.ok': { lv: 'Lapas sausas (rasas punkts {dp} °C)', en: 'Leaves dry (dew point {dp} °C)', ru: 'Листья сухие (точка росы {dp} °C)' },
  'crop.notSet': { lv: 'Kultūraugs nav izvēlēts', en: 'Crop not selected', ru: 'Культура не выбрана' },
  'crop.noBbch': { lv: 'BBCH stadija nav norādīta', en: 'BBCH stage not set', ru: 'Стадия BBCH не указана' },
  'crop.context': { lv: 'BBCH {bbch}', en: 'BBCH {bbch}', ru: 'BBCH {bbch}' },
  'crop.missingForProduct': { lv: 'Norādiet kultūraugu un BBCH – {product} ir stadijas ierobežojums', en: 'Set crop and BBCH – {product} has a stage restriction', ru: 'Укажите культуру и BBCH — у {product} есть ограничение по стадии' },
  'crop.outside': { lv: 'BBCH {bbch} ārpus {product} atļautā {lo}–{hi}', en: 'BBCH {bbch} outside {product} allowed {lo}–{hi}', ru: 'BBCH {bbch} вне разрешённого для {product} {lo}–{hi}' },
  'crop.inside': { lv: 'BBCH {bbch} atbilst {product} ({lo}–{hi})', en: 'BBCH {bbch} within {product} label ({lo}–{hi})', ru: 'BBCH {bbch} соответствует {product} ({lo}–{hi})' },
};

export function formatReason(reason: CheckResult['reason'] | null | undefined, lang: Lang): string {
  if (!reason) return '';
  const tpl = REASONS[reason.key]?.[lang] ?? reason.key;
  return tpl.replace(/\{(\w+)\}/g, (_, k) => String(reason.params?.[k] ?? ''));
}

export const CHECK_LABELS: Record<CheckId, L10n> = {
  wind: { lv: 'Vējš (10 min vid.)', en: 'Wind (10 min mean)', ru: 'Ветер (средний за 10 мин)' },
  gust: { lv: 'Vēja brāzmas', en: 'Wind gusts', ru: 'Порывы ветра' },
  rain: { lv: 'Lietus', en: 'Rain', ru: 'Дождь' },
  temp: { lv: 'Gaisa temperatūra', en: 'Air temperature', ru: 'Температура воздуха' },
  humidity: { lv: 'Relatīvais mitrums', en: 'Relative humidity', ru: 'Относительная влажность' },
  deltaT: { lv: 'Delta T', en: 'Delta T', ru: 'Delta T' },
  inversion: { lv: 'Inversijas risks', en: 'Inversion risk', ru: 'Риск инверсии' },
  frost: { lv: 'Salna (−12 h / +12 h min)', en: 'Frost (−12 h / +12 h min)', ru: 'Заморозок (мин. −12 ч / +12 ч)' },
  dew: { lv: 'Rasa / lapu mitrums', en: 'Dew / leaf wetness', ru: 'Роса / влажность листьев' },
  crop: { lv: 'Kultūrauga stadija', en: 'Crop stage', ru: 'Стадия культуры' },
};

export const FLAG_LABELS = {
  green: { lv: 'Var smidzināt', en: 'OK to spray', ru: 'Можно опрыскивать' },
  amber: { lv: 'Uzmanīgi', en: 'Caution', ru: 'Осторожно' },
  red: { lv: 'Nesmidzināt', en: 'Do not spray', ru: 'Не опрыскивать' },
} as const;
