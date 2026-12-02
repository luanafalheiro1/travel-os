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

export async function weatherAt(lat: number, lng: number): Promise<Wx | null> {
  const k = lat.toFixed(2) + ',' + lng.toFixed(2);
  const c = cache[k];
  if (c && Date.now() - c.at < 30 * 60e3) return c.wx;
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
