import type { Leg, Trip } from '../types';
import { norm } from './util';

/** Cidade base de um ponto ("Londres Heathrow (T5)" -> "londres"). */
const base = (s: string) => norm(s.replace(/\(.*?\)/g, ' ')).split(' ')[0] || '';
const mins = (date: string, hm?: string) => new Date(`${date}T${hm || '00:00'}:00`).getTime() / 60000;

/** Se este trecho chega numa cidade que não é destino da viagem e o próximo sai dela em menos de 24 h, é escala. */
export function layoverAfter(t: Trip, i: number): { city: string; wait: string } | null {
  const a: Leg | undefined = t.legs[i], b: Leg | undefined = t.legs[i + 1];
  if (!a || !b) return null;
  const city = base(a.to);
  if (!city || city !== base(b.from)) return null;
  const dest = new Set([...(t.cities || []), 'Rio'].map(c => base(c)));
  if (dest.has(city)) return null;
  const gap = mins(b.date, b.dep) - mins(a.arrDate || a.date, a.arr);
  if (!(gap >= 0 && gap < 24 * 60)) return null;
  const h = Math.floor(gap / 60), m = Math.round(gap % 60);
  return { city: a.to.replace(/\(.*?\)/g, '').trim(), wait: h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min` };
}
/** Os trechos que chegam ou saem de uma escala. */
export function layoverLegs(t: Trip): Set<string> {
  const s = new Set<string>();
  t.legs.forEach((l, i) => { if (layoverAfter(t, i)) { s.add(l.id); s.add(t.legs[i + 1].id); } });
  return s;
}
