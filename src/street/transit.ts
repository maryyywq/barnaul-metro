/** Real public transport near the stations, by OpenStreetMap: numbers for the stop plates and end points for the boards. */
import type { StationId } from '../data/network';

export type Kind = 'bus' | 'trolley' | 'tram';
/** A route on the avenue: far is where it goes away from the start of the street, near is the way back. */
export interface Route { kind: Kind; no: string; far: string; near: string }
const ENDS: Record<Kind, Record<string, [string, string]>> = {
  bus: {
    1: ['Барнаульский зоопарк', 'Спартак-2'], 2: ['Санаторий «Энергетик»', 'пос. Ильича'], 10: ['ул. Взлётная', 'Спартак-2'], 17: ['ул. Лазурная', 'пл. Спартака'], 20: ['пос. Лесной', 'пл. Спартака'], 35: ['Санаторий «Энергетик»', 'Речной вокзал'], 55: ['Площадь Победы', 'пос. Южный'], 57: ['ул. Кавалерийская', 'Спартак-2'],
    '79т': ['пос. Куета', 'Гипермаркет'], '120т': ['Коттеджи', 'Гипермаркет'], '121т': ['пос. Октябрьский', 'Оптово-розничный рынок'],
  },
  trolley: { 1: ['Барнаульский зоопарк', 'Речной вокзал'], 6: ['Солнечная поляна', 'Площадь Победы'], 7: ['ул. Взлётная', 'Речной вокзал'] },
  tram: { 1: ['Докучаево', 'пл. Свободы'], 3: ['Пивзавод', 'пос. Восточный'], 4: ['Депо № 1', 'пос. Восточный'], 5: ['ст. Мясокомбинат', 'пл. Свободы'], 7: ['Депо № 3', 'Кордон'], 9: ['Докучаево', 'Докучаево'], 10: ['Докучаево', 'Докучаево'] },
};
type Row = Partial<Record<Kind, string>>;
const LINES: Record<StationId, Row> = {
  rechnoy: { trolley: '1 7', bus: '1 10 35 40 53 57 60 110 14т 25э 27т 42т 43т 73т 78т 125т 144т 202т' }, demidovskaya: { tram: '1 5 7', bus: '2 17 20 28 40 55 57 60 77 108 14т 43т 73т 205т' }, sovetov: { trolley: '1', bus: '1 10 20 35 53 55 109 110 25э 27т 42т 125т 144т' },
  oktyabrya: { trolley: '1', tram: '1 4 7', bus: '1 2 9 10 17 20 35 37 53 55 57 60 77 109 110 14т 25э 27т 42т 43т 65т 75т 78т 125т 144т 205т' }, transmash: { trolley: '1', bus: '1 35 57' }, kosmonavtov: { trolley: '1', tram: '1 9 10', bus: '21 25 25э 79т 120т' },
  vokzal: { trolley: '6', tram: '1 4 7', bus: '2 9 17 20 37 55 57 60 77 108 110 14т 27т 43т 65т 73т 75т 78т 205т' }, malakhova: { tram: '3 10', trolley: '7', bus: '9 20 37 110 27т 73т 78т' }, pavlovsky: { bus: '9 17 20 37 110 138 149 27т 73т 79т 120т 121т 144т' }, vlasikha: { bus: '20 137 138 149 120т' },
  izumrudny: { bus: '78т' }, potok: { bus: '35 57 14т 79т 120т' }, yubileyny: { trolley: '6 7', bus: '17 43т 144т' }, pokrovskaya: { tram: '4 5' }, kutuzovskaya: { tram: '4 5' },
};
/** Numbers for the plate of a stop. */
export const numbers = (id: StationId, kind: Kind): string[] => (LINES[id][kind] ?? '').split(' ').filter(Boolean);
/** Routes that vehicles are shown with: those whose ends are known, or just the numbers when none is. */
export function routes(id: StationId, kind: Kind): Route[] {
  const all = numbers(id, kind), known = all.filter((n) => ENDS[kind][n]); return (known.length ? known : all).map((no) => ({ kind, no: no.replace('т', ''), far: ENDS[kind][no]?.[0] ?? '', near: ENDS[kind][no]?.[1] ?? '' }));
}
/** Streets with trolleybus wires over the avenue. */
export const wired = (id: StationId) => !!LINES[id].trolley && id !== 'vokzal';
