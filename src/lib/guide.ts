import { SUPABASE_KEY, SUPABASE_URL, spaceId, supa, APP_URL } from './sync';
import { getDB, updateTrip } from './store';
import { cityInfo } from '../data/cities';
import type { Trip } from '../types';
import { peopleOf } from '../data/seed';

/* Guia público: uma cópia "limpa" do roteiro, sem números de reserva, preços,
   documentos, finanças nem diário. Fica numa tabela que qualquer pessoa com o link lê. */

export interface GuideOpts { stays: boolean; eats: boolean; tips: boolean; notes: boolean; authors: boolean; times: boolean }
export const DEFAULT_OPTS: GuideOpts = { stays: true, eats: true, tips: true, notes: true, authors: true, times: true };

export interface GuidePlace { name: string; time?: string; note?: string; q?: string; lat?: number; lng?: number; placeId?: string; cat?: string }
export interface GuideData {
  v: 1; title: string; start: string; end: string; cities: string[]; description?: string; by?: string; cover?: string; k?: string;
  cityQ: Record<string, string>;
  days: { date: string; city: string; title?: string; note?: string; items: GuidePlace[] }[];
  stays?: { name: string; city: string; checkin: string; checkout: string; q?: string }[];
  legs: { date: string; from: string; to: string; mode: string; dep?: string; arr?: string }[];
  eats?: { name: string; city: string; note?: string; q?: string; love?: boolean }[];
  tips?: { city: string; title: string; items: string[] }[];
  at: number;
}

export function buildGuide(t: Trip, o: GuideOpts): GuideData {
  const s = getDB().settings;
  const people = peopleOf(s);
  const cityQ: Record<string, string> = {};
  [...new Set([...t.cities, ...t.days.map(d => d.city)])].filter(Boolean).forEach(c => { const q = cityInfo(c)?.q; if (q) cityQ[c] = q; });
  return {
    v: 1, title: t.name, start: t.start, end: t.end, cities: t.cities, description: t.description,
    by: o.authors ? people.join(' & ') : undefined,
    cover: t.cover?.kind === 'google' ? t.cover.q : t.coverQuery || cityInfo(t.cities[0])?.q || t.name,
    k: s.mapsKey || undefined,
    cityQ,
    days: t.days.map(d => ({
      date: d.date, city: d.city, title: d.title, note: o.notes ? d.note : undefined,
      items: d.items.map(i => ({ name: i.name, time: o.times ? i.time : undefined, note: o.notes ? i.note : undefined, q: i.q || undefined, lat: i.geo?.lat, lng: i.geo?.lng, placeId: i.placeId, cat: i.category })),
    })),
    stays: o.stays ? t.stays.map(x => ({ name: x.name, city: x.city, checkin: x.checkin, checkout: x.checkout, q: x.q })) : undefined,
    legs: t.legs.map(l => ({ date: l.date, from: l.from, to: l.to, mode: l.mode, dep: o.times ? l.dep : undefined, arr: o.times ? l.arr : undefined })),
    // só os que vocês marcaram como "precisamos ir" ou "vontade de comer lá"
    eats: o.eats ? (t.eats || []).map(e => { const v = Object.values(e.votes || {}); const p = e.prio || (v.includes('love') ? 'must' : v.includes('up') ? 'want' : v.includes('down') ? 'meh' : null); return { e, p }; })
      .filter(x => x.p === 'must' || x.p === 'want').map(({ e, p }) => ({ name: e.name, city: e.city, note: o.notes ? e.note : undefined, q: e.q || e.name + ', ' + e.city, love: p === 'must' })) : undefined,
    tips: o.tips ? t.tips : undefined,
    at: Date.now(),
  };
}

const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
export const guideURL = (id: string) => APP_URL.replace(/#.*$/, '') + '#/guia/' + id;

/** Publica (ou atualiza) o guia. Precisa estar logado no espaço. */
export async function publishGuide(t: Trip, o: GuideOpts): Promise<string> {
  const c = supa(); const space = spaceId();
  if (!c || !space) throw new Error('Entre com sua conta em Ajustes para publicar o guia.');
  const id = t.guide?.id || rnd();
  const { error } = await c.from('public_guides').upsert({ id, space_id: space, data: buildGuide(t, o) });
  if (error) throw new Error(/relation|does not exist|schema cache/i.test(error.message) ? 'O banco ainda não tem a tabela de guias. Avise para configurar.' : error.message);
  updateTrip(t.id, tr => { tr.guide = { id, at: Date.now(), opts: o }; });
  return id;
}

export async function unpublishGuide(t: Trip) {
  const c = supa(); if (!c || !t.guide) return;
  await c.from('public_guides').delete().eq('id', t.guide.id);
  updateTrip(t.id, tr => { delete tr.guide; });
}

/** Leitura pública, sem login. */
export async function fetchGuide(id: string): Promise<GuideData | null> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/public_guides?id=eq.${encodeURIComponent(id)}&select=data`, { headers: { apikey: SUPABASE_KEY } });
  if (!r.ok) throw new Error('load');
  const j = await r.json();
  return j[0]?.data || null;
}
