import { useEffect, useState } from 'react';

/* Tempo agora em cada cidade, pelo Open-Meteo (gratuito, sem chave). */
export interface Wx { temp: number; code: number; day: boolean }
const KEY = 'travelos:wx:v1';
let cache: Record<string, { at: number; wx: Wx }> = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();

export function wxLabel(code: number, day = true): [string, string] {
  if (code === 0) return [day ? '☀️' : '🌙', 'Céu limpo'];
  if (code <= 2) return [day ? '🌤️' : '☁️', 'Poucas nuvens'];
  if (code === 3) return ['☁️', 'Nublado'];
  if (code === 45 || code === 48) return ['🌫️', 'Neblina'];
  if (code >= 51 && code <= 57) return ['🌦️', 'Garoa'];
  if (code >= 61 && code <= 67) return ['🌧️', 'Chuva'];
  if (code >= 71 && code <= 77) return ['🌨️', 'Neve'];
  if (code >= 80 && code <= 82) return ['🌦️', 'Pancadas de chuva'];
  if (code >= 85 && code <= 86) return ['🌨️', 'Neve'];
  if (code >= 95) return ['⛈️', 'Tempestade'];
  return ['🌡️', ''];
}

export async function weatherAt(lat: number, lng: number, maxAge = 30 * 60e3): Promise<Wx | null> {
  const k = lat.toFixed(2) + ',' + lng.toFixed(2);
  const c = cache[k];
  if (c && Date.now() - c.at < maxAge) return c.wx;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,is_day`);
    if (!r.ok) return c?.wx || null;
    const j = await r.json();
    const wx: Wx = { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, day: j.current.is_day === 1 };
    cache[k] = { at: Date.now(), wx };
    try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* cheio */ }
    return wx;
  } catch { return c?.wx || null; }
}

export function useWeather(lat?: number, lng?: number) {
  const [wx, setWx] = useState<Wx | null>(null);
  useEffect(() => { if (lat == null || lng == null) return; let live = true; weatherAt(lat, lng).then(w => live && setWx(w)); return () => { live = false; }; }, [lat, lng]);
  return wx;
}

/* Tempo onde o aparelho está agora (pede a localização uma vez; o navegador/iPhone lembra a resposta). */
const HKEY = 'travelos:here:v1';
type Here = { lat: number; lng: number; at: number };
const readHere = (): Here | null => { try { return JSON.parse(localStorage.getItem(HKEY) || 'null'); } catch { return null; } };
function locate(): Promise<Here | null> {
  return new Promise(res => {
    if (!('geolocation' in navigator)) return res(null);
    navigator.geolocation.getCurrentPosition(
      p => { const h = { lat: p.coords.latitude, lng: p.coords.longitude, at: Date.now() }; try { localStorage.setItem(HKEY, JSON.stringify(h)); } catch { /* */ } res(h); },
      () => res(null), { enableHighAccuracy: false, maximumAge: 10 * 60e3, timeout: 15000 });
  });
}
export function useHereWeather() {
  const [wx, setWx] = useState<Wx | null>(null);
  useEffect(() => {
    let on = true;
    const run = async () => {
      if (document.visibilityState !== 'visible') return;
      const last = readHere();
      if (last && on) weatherAt(last.lat, last.lng, 10 * 60e3).then(w => on && w && setWx(w));
      const h = await locate();
      if (h && on) weatherAt(h.lat, h.lng, 10 * 60e3).then(w => on && w && setWx(w));
    };
    run();
    const t = setInterval(run, 15 * 60e3);
    document.addEventListener('visibilitychange', run);
    return () => { on = false; clearInterval(t); document.removeEventListener('visibilitychange', run); };
  }, []);
  return wx;
}
