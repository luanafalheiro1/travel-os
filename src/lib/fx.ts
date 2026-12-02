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
    const r = await fetch('https://api.frankfurter.app/latest?from=EUR&to=BRL,GBP,CHF,USD');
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
