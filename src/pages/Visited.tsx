import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Globe2, Loader2, MapPin, Plus, Search, X } from 'lucide-react';
import { update, useDB } from '../lib/store';
import { useMe } from '../lib/me';
import { cityInfo } from '../data/cities';
import { today, uid } from '../lib/util';
import type { Visited as V } from '../types';

/** Bandeira a partir do código do país (BR -> 🇧🇷). */
const flag = (cc?: string) => cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map(c => 0x1f1a5 + c.charCodeAt(0))) : '🏳️';
const CC: Record<string, string> = { 'Brasil': 'BR', 'Espanha': 'ES', 'Reino Unido': 'GB', 'Inglaterra': 'GB', 'Escócia': 'GB', 'França': 'FR', 'Itália': 'IT', 'Holanda': 'NL', 'Países Baixos': 'NL', 'Bélgica': 'BE', 'Suíça': 'CH', 'Portugal': 'PT', 'Alemanha': 'DE', 'Argentina': 'AR', 'Chile': 'CL', 'Estados Unidos': 'US' };

interface Hit { name: string; country: string; cc?: string; admin?: string; lat: number; lng: number }
async function geocode(q: string): Promise<Hit[]> {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=pt&format=json`);
  if (!r.ok) return [];
  const j = await r.json();
  return (j.results || []).map((x: { name: string; country?: string; country_code?: string; admin1?: string; latitude: number; longitude: number }) =>
    ({ name: x.name, country: x.country || '', cc: x.country_code, admin: x.admin1, lat: x.latitude, lng: x.longitude }));
}

export default function Visited() {
  const db = useDB();
  const [me] = useMe();
  const list = useMemo(() => [...(db.visited || [])].sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name)), [db.visited]);
  const countries = useMemo(() => {
    const m = new Map<string, { cc?: string; cities: V[] }>();
    list.forEach(v => { const k = v.country || 'Outro'; const e = m.get(k) || { cc: v.cc, cities: [] }; e.cities.push(v); m.set(k, e); });
    return [...m.entries()];
  }, [list]);
  const [q, setQ] = useState(''); const [hits, setHits] = useState<Hit[] | null>(null); const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string | null>(null);

  // cidades das viagens que já terminaram e ainda não estão no mapa
  const suggest = useMemo(() => {
    const td = today(); const have = new Set(list.map(v => v.name.toLowerCase()));
    const out: { name: string; trip: string; year: string }[] = [];
    db.trips.filter(t => t.end < td).forEach(t => t.cities.forEach(c => { if (!have.has(c.toLowerCase()) && cityInfo(c) && !out.some(o => o.name === c)) out.push({ name: c, trip: t.name, year: t.start.slice(0, 4) }); }));
    return out;
  }, [db.trips, list]);

  const add = (h: Hit, when?: string) => {
    if (list.some(v => v.name.toLowerCase() === h.name.toLowerCase() && Math.abs(v.lat - h.lat) < 0.3)) return;
    const v: V = { id: uid(), name: h.name, country: h.country, cc: h.cc, lat: h.lat, lng: h.lng, when, by: me, ts: Date.now() };
    update(d => { d.visited = [...(d.visited || []), v]; });
    setSel(v.id);
  };
  const addKnown = (name: string, year: string) => { const ci = cityInfo(name); if (ci) add({ name, country: ci.country, cc: CC[ci.country], lat: ci.lat, lng: ci.lng }, year); };
  const remove = (id: string) => update(d => { d.visited = (d.visited || []).filter(x => x.id !== id); });
  const search = async (e?: React.FormEvent) => { e?.preventDefault(); if (q.trim().length < 2) return; setBusy(true); try { setHits(await geocode(q.trim())); } catch { setHits([]); } setBusy(false); };

  return (
    <div className="stack-lg">
      <div><span className="eyebrow">{db.settings.spaceName || 'Pelu Mundo'}</span><h1>Nosso mapa</h1>
        <p className="muted">Todos os lugares onde vocês já estiveram juntos. Busquem a cidade e marquem.</p></div>

      <div className="visit-stats">
        <div><b>{countries.length}</b><small>{countries.length === 1 ? 'país' : 'países'}</small></div>
        <div><b>{list.length}</b><small>{list.length === 1 ? 'cidade' : 'cidades'}</small></div>
        <div className="visit-flags">{countries.map(([c, e]) => <span key={c} title={c}>{flag(e.cc)}</span>)}</div>
      </div>

      <VisitMap list={list} sel={sel} onSel={setSel} />

      <section className="card pad stack">
        <h2 className="row"><Plus size={20} />Marcar um lugar</h2>
        <form className="row" onSubmit={search}>
          <input value={q} onChange={e => { setQ(e.target.value); setHits(null); }} placeholder="Nome da cidade (ex.: Lisboa, Gramado, Paris)" style={{ flex: 1 }} />
          <button className="btn btn-primary" disabled={busy || q.trim().length < 2}>{busy ? <Loader2 className="spin" size={16} /> : <Search size={16} />}Buscar</button>
        </form>
        {hits && (hits.length ? <ul className="visit-hits">{hits.map((h, i) => {
          const had = list.some(v => v.name.toLowerCase() === h.name.toLowerCase() && Math.abs(v.lat - h.lat) < 0.3);
          return <li key={i}><span>{flag(h.cc)} <b>{h.name}</b><small className="muted">{[h.admin, h.country].filter(Boolean).join(', ')}</small></span>
            <button className="btn btn-sm" disabled={had} onClick={() => { add(h); setHits(null); setQ(''); }}>{had ? 'Já está' : <><MapPin size={14} />Marcar</>}</button></li>;
        })}</ul> : <p className="muted small">Nada encontrado. Tente o nome em outra grafia.</p>)}
        {suggest.length > 0 && <div className="stack-xs">
          <small className="muted">Das viagens que vocês já fizeram:</small>
          <div className="row wrap" style={{ gap: 6 }}>{suggest.map(s => <button key={s.name} className="chip-btn sm" onClick={() => addKnown(s.name, s.year)}><Plus size={13} />{s.name}</button>)}</div>
        </div>}
      </section>

      {countries.length > 0 && <section className="card pad stack">
        <h2 className="row"><Globe2 size={20} />Por país</h2>
        {countries.map(([c, e]) => (
          <div key={c} className="visit-country">
            <b>{flag(e.cc)} {c} <small className="muted">· {e.cities.length}</small></b>
            <div className="row wrap" style={{ gap: 6 }}>{e.cities.map(v => (
              <span key={v.id} className={'chip' + (sel === v.id ? ' on' : '')} onClick={() => setSel(v.id)}>{v.name}{v.when ? <small className="muted"> {v.when}</small> : null}
                <button className="chip-x" aria-label={`Tirar ${v.name} do mapa`} onClick={ev => { ev.stopPropagation(); if (confirm(`Tirar ${v.name} do mapa?`)) remove(v.id); }}><X size={12} /></button></span>
            ))}</div>
          </div>
        ))}
      </section>}
      {!list.length && <p className="muted small">Ainda não tem nenhum lugar marcado.</p>}
    </div>
  );
}

function VisitMap({ list, sel, onSel }: { list: V[]; sel: string | null; onSel: (id: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const marks = useRef<Record<string, L.CircleMarker>>({});
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { worldCopyJump: true, zoomControl: true, attributionControl: true }).setView([20, -20], 2);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 18, subdomains: 'abcd', attribution: '© OpenStreetMap · © CARTO' }).addTo(m);
    layer.current = L.layerGroup().addTo(m); map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const m = map.current, g = layer.current; if (!m || !g) return;
    g.clearLayers(); marks.current = {};
    list.forEach(v => {
      const c = L.circleMarker([v.lat, v.lng], { radius: 8, weight: 2, color: '#fff', fillColor: '#c2537a', fillOpacity: 0.95 })
        .bindPopup(`<b>${esc(v.name)}</b><br>${esc(v.country)}${v.when ? ' · ' + esc(v.when) : ''}`).on('click', () => onSel(v.id));
      c.addTo(g); marks.current[v.id] = c;
    });
    if (list.length) m.fitBounds(L.latLngBounds(list.map(v => [v.lat, v.lng] as [number, number])).pad(0.3), { maxZoom: 6 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);
  useEffect(() => { const c = sel && marks.current[sel]; if (c && map.current) { map.current.setView(c.getLatLng(), Math.max(map.current.getZoom(), 5)); c.openPopup(); } }, [sel, list]);
  return <div ref={el} className="visit-map card" aria-label="Mapa dos lugares visitados" />;
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
