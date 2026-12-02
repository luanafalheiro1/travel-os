import { useMemo, useState } from 'react';
import { CalendarPlus, Check, ExternalLink, Heart, MapPin, ThumbsDown, ThumbsUp, Trash2, UtensilsCrossed } from 'lucide-react';
import { updateTrip } from '../../lib/store';
import { cityInfo } from '../../data/cities';
import { cls, distKm, fmtDM, fmtKm, gmPlace, gmSearch, uid } from '../../lib/util';
import type { Eat, Item, Trip } from '../../types';
import { PlaceSearch, itemFrom } from '../../components/places';
import GMap, { MapGate, type MapMarker } from '../../components/GMap';
import { useMe } from '../../lib/me';
import { useToast } from '../../App';

const coord = (i: { geo?: { lat: number; lng: number }; lat?: number; lng?: number }) => i.geo || null;

/** Onde comer: lista por cidade, com o voto de cada um, no mapa e perto do roteiro do dia. */
export default function Eats({ t }: { t: Trip }) {
  const [me] = useMe();
  const toast = useToast();
  const cities = useMemo(() => [...new Set(t.days.map(d => d.city).filter(Boolean))], [t.days]);
  const eats = t.eats || [];
  const [city, setCity] = useState<string>(() => cities.find(c => eats.some(e => e.city === c)) || cities[0] || '');
  const [sort, setSort] = useState<'love' | 'near' | 'new'>('love');
  const [sel, setSel] = useState<string | null>(null);
  const daysHere = t.days.filter(d => d.city === city);
  const [day, setDay] = useState('');
  const refDay = t.days.find(d => d.date === day) || daysHere[0];
  const dayPts = (refDay?.items || []).filter(i => coord(i)) as (Item & { geo: { lat: number; lng: number } })[];
  const nearest = (e: Eat) => {
    if (!e.geo || !dayPts.length) return null;
    return dayPts.reduce<{ name: string; km: number } | null>((m, i) => { const km = distKm(e.geo!, i.geo); return !m || km < m.km ? { name: i.name, km } : m; }, null);
  };
  const score = (e: Eat) => Object.values(e.votes || {}).reduce((s, v) => s + (v === 'love' ? 3 : v === 'up' ? 1 : -2), 0);
  const list = eats.filter(e => e.city === city).sort((a, b) => sort === 'near' ? (nearest(a)?.km ?? 1e9) - (nearest(b)?.km ?? 1e9) : sort === 'love' ? score(b) - score(a) || b.ts - a.ts : b.ts - a.ts);
  const ci = cityInfo(city);
  const set = (id: string, fn: (e: Eat) => void) => updateTrip(t.id, tr => { const e = tr.eats?.find(x => x.id === id); if (e) fn(e); });
  const vote = (e: Eat, v: 'up' | 'down' | 'love') => set(e.id, x => { x.votes = { ...(x.votes || {}) }; if (x.votes[me] === v) delete x.votes[me]; else x.votes[me] = v; });
  const markers: MapMarker[] = [
    ...list.filter(e => e.geo).map((e, k) => ({ id: e.id, pos: e.geo!, title: e.name, label: String(k + 1), color: '#E07A5F' })),
    ...dayPts.map(i => ({ id: 'it:' + i.id, pos: i.geo, title: `${i.name} (roteiro ${refDay ? fmtDM(refDay.date) : ''})`, color: '#5B7FC4', small: true })),
  ];

  return (
    <div className="stack">
      <section className="card pad stack-sm">
        <div className="row wrap"><h2 className="row"><UtensilsCrossed size={20} />Onde comer</h2><span className="sp" />
          <div className="seg">{([['love', 'Favoritos'], ['near', 'Mais perto'], ['new', 'Recentes']] as const).map(([k, l]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>)}</div></div>
        <div className="chips-row scroll">{cities.map(c => <button key={c} className={cls('chip-btn', city === c && 'on')} onClick={() => { setCity(c); setDay(''); }}>{c} <small>{eats.filter(e => e.city === c).length}</small></button>)}</div>
        <PlaceSearch bias={ci ? { lat: ci.lat, lng: ci.lng } : undefined} placeholder={`Restaurante, café, bar em ${city}…`} onPick={p => {
          updateTrip(t.id, tr => { tr.eats = [...(tr.eats || []), { id: uid(), name: p.name, city, geo: p.geo, placeId: p.placeId, address: p.address, q: p.address ? `${p.name}, ${p.address}` : `${p.name}, ${city}`, by: me, votes: { [me]: 'up' }, ts: Date.now() }]; });
          toast(`${p.name} entrou em Onde comer`);
        }} />
        {daysHere.length > 0 && <div className="row wrap small"><span className="muted">Distância até o roteiro de</span>
          <select value={refDay?.date || ''} onChange={e => setDay(e.target.value)}>{daysHere.map(d => <option key={d.date} value={d.date}>{fmtDM(d.date)} · {d.title || d.city}</option>)}</select></div>}
      </section>

      <div className="eats">
        <div className="stack-sm">
          {!list.length && <p className="muted center" style={{ padding: 20 }}>Nenhum lugar em {city} ainda. Busquem acima e votem: 👍 quero ir, ❤️ imperdível, 👎 não.</p>}
          {list.map((e, k) => {
            const n = nearest(e);
            return (
              <article key={e.id} className={cls('eat card', sel === e.id && 'on', e.visited && 'done')} onMouseEnter={() => setSel(e.id)}>
                <span className="eat-n">{k + 1}</span>
                <div className="eat-b">
                  <b>{e.name}</b>
                  {e.address && <small className="muted">{e.address}</small>}
                  {n && <small className={n.km < 1 ? 'near-ok' : 'muted'}>📍 {fmtKm(n.km)} de {n.name}</small>}
                  <input className="eat-note" defaultValue={e.note} placeholder="Nota (ex.: barato, pedir a pizza de trufa)" onBlur={x => { if (x.target.value !== (e.note || '')) set(e.id, y => { y.note = x.target.value || undefined; }); }} />
                  <div className="row wrap" style={{ gap: 4 }}>
                    {(['up', 'love', 'down'] as const).map(v => {
                      const who = Object.entries(e.votes || {}).filter(([, x]) => x === v).map(([p]) => p);
                      const Icon = v === 'up' ? ThumbsUp : v === 'love' ? Heart : ThumbsDown;
                      return <button key={v} className={cls('vote', v, e.votes?.[me] === v && 'mine')} onClick={() => vote(e, v)} title={who.join(', ') || 'Votar'} aria-label={`${v === 'up' ? 'Quero ir' : v === 'love' ? 'Imperdível' : 'Não'}${who.length ? ': ' + who.join(' e ') : ''}`}>
                        <Icon size={14} fill={v === 'love' && who.length ? 'currentColor' : 'none'} />{who.length > 0 && <small>{who.map(p => p[0]).join('')}</small>}</button>;
                    })}
                    <span className="sp" />
                    <a className="icon-btn sm" href={e.placeId ? gmPlace(e.name, e.placeId) : gmSearch(e.q || e.name)} target="_blank" rel="noopener" aria-label="Abrir no Google Maps"><ExternalLink size={14} /></a>
                    {refDay && <button className="icon-btn sm" title={`Levar para o roteiro de ${fmtDM(refDay.date)}`} aria-label="Levar para o roteiro" onClick={() => { updateTrip(t.id, tr => { const d = tr.days.find(x => x.date === refDay.date); if (d) d.items.push({ ...itemFrom({ name: e.name, placeId: e.placeId, geo: e.geo, address: e.address, type: 'restaurant' }), note: e.note }); }); toast(`${e.name} foi para o roteiro de ${fmtDM(refDay.date)}`); }}><CalendarPlus size={14} /></button>}
                    <button className={cls('icon-btn sm', e.visited && 'on')} title="Já fomos" aria-label="Marcar como visitado" onClick={() => set(e.id, y => { y.visited = !y.visited; })}><Check size={14} /></button>
                    <button className="icon-btn sm" aria-label="Apagar" onClick={() => updateTrip(t.id, tr => { tr.eats = (tr.eats || []).filter(x => x.id !== e.id); })}><Trash2 size={14} /></button>
                  </div>
                  {e.by && <small className="muted">sugestão de {e.by}</small>}
                </div>
              </article>
            );
          })}
        </div>
        <div className="eats-map">
          <MapGate height={420}>
            {markers.length ? <GMap markers={markers} height={420} selected={sel} onSelect={id => !id.startsWith('it:') && setSel(id)} />
              : <div className="map-gate" style={{ height: 200 }}><MapPin size={24} /><p className="muted small">Os lugares aparecem aqui com número, junto com o roteiro do dia (azul).</p></div>}
          </MapGate>
        </div>
      </div>
    </div>
  );
}
