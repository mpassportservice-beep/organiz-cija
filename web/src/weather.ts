import { deltaT, readingKind, type Reading, type WeatherSnapshotItem } from '@spray/shared';
import type { Ctx } from './App';

/** The weather values shown on screen right now, each with its source – stored with a log record. */
export function weatherItems(ctx: Ctx): WeatherSnapshotItem[] {
  const c = ctx.conditions;
  const lang = ctx.lang;
  if (!c) return [];
  const out: WeatherSnapshotItem[] = [];
  const add = (key: string, label: string, r: Reading | null, unit: string) => {
    if (!r || r.value === null) return;
    out.push({ key, label, value: String(r.value), unit, source: r.sourceLabel, station: r.station, distanceKm: r.distanceKm, time: r.time, kind: readingKind(r) });
  };
  const L = (lv: string, en: string, ru: string = en) => (lang === 'lv' ? lv : lang === 'ru' ? ru : en);
  add('temp', L('Gaisa temperatūra', 'Air temperature', 'Температура воздуха'), c.temp, '°C');
  add('rh', L('Relatīvais mitrums', 'Relative humidity', 'Относительная влажность'), c.rh, '%');
  add('wind', L('Vējš (10 min vid.)', 'Wind (10 min mean)', 'Ветер (средний за 10 мин)'), c.wind, 'm/s');
  add('gust', L('Brāzmas', 'Gusts', 'Порывы'), c.gust, 'm/s');
  add('windDir', L('Vēja virziens (no)', 'Wind direction (from)', 'Направление ветра (откуда)'), c.windDir, '°');
  add('precipNow', L('Nokrišņi šobrīd', 'Precipitation now', 'Осадки сейчас'), c.precipNow, 'mm/h');
  add('dewPoint', L('Rasas punkts', 'Dew point', 'Точка росы'), c.dewPoint, '°C');
  add('cloud', L('Mākoņu daudzums', 'Cloud cover', 'Облачность'), c.cloud, '%');
  const derived = (key: string, label: string, value: string, unit: string, source: string, time = c.time) =>
    out.push({ key, label, value, unit, source, station: '', distanceKm: null, time, kind: 'derived' });
  if (c.temp?.value != null && c.rh?.value != null)
    derived('deltaT', 'Delta T', deltaT(c.temp.value, c.rh.value).toFixed(1), '°C', L('aprēķināts no temp. un mitruma', 'computed from temp and RH', 'рассчитано по темп. и влажности'));
  const fc = ctx.snapshot?.forecast;
  for (const w of c.rain) {
    if (w.prob === null && w.mm === null) continue;
    out.push({ key: `rain${w.hours}h`, label: L(`Lietus ${w.hours} h`, `Rain ${w.hours} h`, `Дождь ${w.hours} ч`), value: `${w.prob ?? '–'} % / ${w.mm ?? '–'} mm`, unit: '',
      source: fc?.sourceLabel ?? '', station: fc?.models.join(' + ') ?? '', distanceKm: 0, time: fc?.fetchedAt ?? c.time, kind: 'forecast' });
  }
  if (c.minTempPast12 !== null) derived('minTempPast12', L('Min. temp. pēdējās 12 h', 'Min temp last 12 h', 'Мин. темп. за последние 12 ч'), c.minTempPast12.toFixed(1), '°C', c.frostSource);
  if (c.minTempNext12 !== null) derived('minTempNext12', L('Min. temp. nākamās 12 h', 'Min temp next 12 h', 'Мин. темп. на ближайшие 12 ч'), c.minTempNext12.toFixed(1), '°C', fc?.sourceLabel ?? '');
  return out;
}
