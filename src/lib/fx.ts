import { useEffect, useState } from 'react';

/* Câmbio do dia em reais, pelo Frankfurter (taxas do Banco Central Europeu, gratuito, sem chave).
   Se a internet cair, usa a última cotação guardada. */
export type Cur = 'EUR' | 'GBP' | 'CHF' | 'USD' | 'BRL';
export const CURS: Cur[] = ['EUR', 'GBP', 'CHF', 'USD', 'BRL'];
export const SYM: Record<Cur, string> = { EUR: '€', GBP: '£', CHF: 'CHF', USD: 'US$', BRL: 'R$' };
export interface Fx { brl: Record<Cur, number>; date: string; at: number }

const KEY = 'travelos:fx:v1';
let cache: Fx | null = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } })();
let inflight: Promise<Fx | null> | null = null;

async function fetchFx(): Promise<Fx | null> {
  try {
    const r = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=BRL,GBP,CHF,USD');
    if (!r.ok) throw new Error();
    const j = await r.json();
    const R = j.rates;
    return { date: j.date, at: Date.now(), brl: { EUR: R.BRL, GBP: R.BRL / R.GBP, CHF: R.BRL / R.CHF, USD: R.BRL / R.USD, BRL: 1 } };
  } catch {
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/EUR');
      const j = await r.json(); const R = j.rates;
      return { date: new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), at: Date.now(), brl: { EUR: R.BRL, GBP: R.BRL / R.GBP, CHF: R.BRL / R.CHF, USD: R.BRL / R.USD, BRL: 1 } };
    } catch { return null; }
  }
}

export function getFx(): Promise<Fx | null> {
  if (cache && Date.now() - cache.at < 6 * 36e5) return Promise.resolve(cache);
  inflight = inflight || fetchFx().then(fx => {
    inflight = null;
    if (fx) { cache = fx; try { localStorage.setItem(KEY, JSON.stringify(fx)); } catch { /* cheio */ } }
    return fx || cache;
  });
  return inflight;
}

export function useFx() {
  const [fx, setFx] = useState<Fx | null>(cache);
  useEffect(() => { let live = true; getFx().then(f => live && setFx(f)); return () => { live = false; }; }, []);
  return fx;
}

export const money = (v: number, c: Cur) => `${SYM[c]} ${v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const toBRL = (fx: Fx | null, v: number, c: Cur) => fx ? v * fx.brl[c] : null;
export const brl = (v: number | null) => v == null ? '' : 'R$ ' + Math.round(v).toLocaleString('pt-BR');

/** Cotação oficial (BCE) de um dia, para comparar com o CET pago na casa de câmbio. */
const HKEY = 'travelos:fxh:v1';
let hist: Record<string, number> = (() => { try { return JSON.parse(localStorage.getItem(HKEY) || '{}'); } catch { return {}; } })();
export async function rateOn(date: string, c: Cur): Promise<number | null> {
  if (c === 'BRL') return 1;
  if (!date) return null;
  const k = date + c; if (hist[k]) return hist[k];
  try {
    const r = await fetch(`https://api.frankfurter.dev/v1/${date}?base=${c}&symbols=BRL`);
    if (!r.ok) return null;
    const j = await r.json(); const v = j.rates?.BRL; if (!v) return null;
    hist[k] = v; try { localStorage.setItem(HKEY, JSON.stringify(hist)); } catch { /* cheio */ }
    return v;
  } catch { return null; }
}
export function useRateOn(date: string, c: Cur) {
  const [v, setV] = useState<number | null>(hist[date + c] || null);
  useEffect(() => { let live = true; if (date) rateOn(date, c).then(x => live && setV(x)); return () => { live = false; }; }, [date, c]);
  return v;
}
export const rate = (v: number) => v.toFixed(4).replace('.', ',');

/** Cotação oficial dos últimos dias (para saber se hoje está barato). Guarda um dia. */
const SKEY = 'travelos:fxs:v1';
export async function fxSeries(c: Cur, days = 30): Promise<{ date: string; v: number }[]> {
  if (c === 'BRL') return [];
  let store: Record<string, { at: number; s: { date: string; v: number }[] }> = {};
  try { store = JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch { /* */ }
  const k = c + days; if (store[k] && Date.now() - store[k].at < 12 * 36e5) return store[k].s;
  try {
    const from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
    const r = await fetch(`https://api.frankfurter.dev/v1/${from}..?base=${c}&symbols=BRL`);
    const j = await r.json();
    const s = Object.entries(j.rates || {}).map(([date, x]) => ({ date, v: (x as { BRL: number }).BRL })).sort((a, b) => a.date.localeCompare(b.date));
    store[k] = { at: Date.now(), s }; try { localStorage.setItem(SKEY, JSON.stringify(store)); } catch { /* */ }
    return s;
  } catch { return store[k]?.s || []; }
}
export function useFxSeries(c?: Cur, days = 30) {
  const [s, setS] = useState<{ date: string; v: number }[]>([]);
  useEffect(() => { if (!c || c === 'BRL') return; let live = true; fxSeries(c, days).then(x => live && setS(x)); return () => { live = false; }; }, [c, days]);
  return s;
}
