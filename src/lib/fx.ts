import { useEffect, useState } from 'react';

/* Câmbio em reais, em tempo real: dólar e euro pela Binance (ao segundo), libra e franco pela AwesomeAPI (cruzados pelo dólar).
   O par EUR-BRL dessa fonte às vezes fica parado, então tudo é calculado pelo dólar (USD-BRL x EUR-USD etc.),
   que são os pares mais negociados. Se cair, usa o Frankfurter (BCE, 1x por dia) e, sem internet, a última guardada. */
export type Cur = 'EUR' | 'GBP' | 'CHF' | 'USD' | 'BRL';
export const CURS: Cur[] = ['EUR', 'GBP', 'CHF', 'USD', 'BRL'];
export const SYM: Record<Cur, string> = { EUR: '€', GBP: '£', CHF: 'CHF', USD: 'US$', BRL: 'R$' };
export interface Fx { brl: Record<Cur, number>; date: string; at: number; live?: boolean; time?: string }

const KEY = 'travelos:fx:v2';
const FRESH = 5 * 60e3;
let cache: Fx | null = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } })();
let inflight: Promise<Fx | null> | null = null;
const subs = new Set<(f: Fx | null) => void>();

/** Um par na AwesomeAPI. Cada par na sua própria URL: a URL com vários pares juntos fica parada no cache deles por até 20 min. */
async function awe(pair: string): Promise<{ v: number; ts: number }> {
  const r = await fetch(`https://economia.awesomeapi.com.br/last/${pair}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(pair);
  const x = (await r.json())[pair.replace('-', '')];
  const v = (Number(x.bid) + Number(x.ask)) / 2; if (!v) throw new Error(pair);
  return { v, ts: Number(x.timestamp) * 1000 };
}
/** Dólar e euro ao segundo pela Binance (USDT/BRL acompanha o dólar comercial; EUR/USDT o euro). */
async function binance(): Promise<{ usd: number; eurusd: number }> {
  const r = await fetch('https://api.binance.com/api/v3/ticker/price?symbols=%5B%22USDTBRL%22,%22EURUSDT%22%5D', { cache: 'no-store' });
  if (!r.ok) throw new Error('binance');
  const j: { symbol: string; price: string }[] = await r.json();
  const g = (s: string) => Number(j.find(x => x.symbol === s)?.price);
  const usd = g('USDTBRL'), eurusd = g('EURUSDT');
  if (!(usd > 3 && usd < 10) || !(eurusd > 0.8 && eurusd < 1.5)) throw new Error('binance');
  return { usd, eurusd };
}
async function live(): Promise<Fx> {
  const [bn, gbp, chf] = await Promise.all([binance().catch(() => null), awe('GBP-USD'), awe('USD-CHF')]);
  let usd: number, eurusd: number, at: number;
  if (bn) { usd = bn.usd; eurusd = bn.eurusd; at = Date.now(); }
  else { const [u, e] = await Promise.all([awe('USD-BRL'), awe('EUR-USD')]); usd = u.v; eurusd = e.v; at = Math.min(u.ts, e.ts); }
  const t = new Date(at);
  return { live: true, at: Date.now(), date: t.toISOString().slice(0, 10), time: t.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    brl: { USD: usd, EUR: usd * eurusd, GBP: usd * gbp.v, CHF: usd / chf.v, BRL: 1 } };
}
async function ecb(): Promise<Fx> {
  const r = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=BRL,GBP,CHF,USD');
  if (!r.ok) throw new Error();
  const j = await r.json(); const R = j.rates;
  return { date: j.date, at: Date.now(), brl: { EUR: R.BRL, GBP: R.BRL / R.GBP, CHF: R.BRL / R.CHF, USD: R.BRL / R.USD, BRL: 1 } };
}
async function fetchFx(): Promise<Fx | null> {
  try { return await live(); } catch { try { return await ecb(); } catch { return null; } }
}

export function getFx(force = false): Promise<Fx | null> {
  if (!force && cache?.live && Date.now() - cache.at < FRESH) return Promise.resolve(cache);
  inflight = inflight || fetchFx().then(fx => {
    inflight = null;
    if (fx) { cache = fx; try { localStorage.setItem(KEY, JSON.stringify(fx)); } catch { /* cheio */ } subs.forEach(f => f(fx)); }
    return fx || cache;
  });
  return inflight;
}

// enquanto o app está aberto e visível, atualiza a cada 5 minutos (e ao voltar para ele)
if (typeof window !== 'undefined') {
  setInterval(() => { if (document.visibilityState === 'visible' && subs.size) getFx(); }, FRESH);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && subs.size) getFx(); });
}

export function useFx() {
  const [fx, setFx] = useState<Fx | null>(cache);
  useEffect(() => {
    let on = true; const f = (x: Fx | null) => { if (on) setFx(x); };
    subs.add(f); getFx().then(f);
    return () => { on = false; subs.delete(f); };
  }, []);
  return fx;
}
/** "ao vivo, 14:20" ou "BCE, 03/12" */
export const fxWhen = (fx: Fx) => fx.live ? `ao vivo · ${fx.time}` : `BCE · ${fx.date.split('-').reverse().slice(0, 2).join('/')}`;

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
