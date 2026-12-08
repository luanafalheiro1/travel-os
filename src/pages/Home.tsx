import { fxCheck, goalStats } from './Goals';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BedDouble, CheckCircle2, ChevronRight, CircleDashed, Compass, Loader2, MapPin, Plane, Sparkles, Ticket } from 'lucide-react';
import { useDB } from '../lib/store';
import { EXPLORE_TYPES, searchNearby, useMaps, type FoundPlace } from '../lib/gmaps';
import { cityInfo, flag, countryCode, flagCC } from '../data/cities';
import { MonthCalendar, type CalMark, longDate } from '../components/bits';
import { CityTile, CoverButton, CoverImg, CoverPicker, LiveCountdown, departure } from '../components/trip-ui';
import { updateTrip } from '../lib/store';
import GMap, { type MapMarker } from '../components/GMap';
import { SuggestionRow } from '../components/places';
import { useToast } from '../App';
import { addDays, diffDays, distKm, fmtDM, fmtKm, fmtRange, norm, toMin, today } from '../lib/util';
import type { Trip } from '../types';
import { CURS, SYM, brl, useFx, type Cur } from '../lib/fx';
import FxStamp from '../components/FxStamp';
import { useWeather, wxLabel } from '../lib/weather';

export const TRIP_COLORS = ['#4F46E5', '#0EA5E9', '#16A34A', '#F59E0B', '#EC4899', '#7C3AED', '#0F766E'];
export const STATUS_COLOR: Record<string, string> = { 'Concluída': '#16A34A', 'Planejamento': '#4F46E5', 'Reservada': '#0EA5E9', 'Em andamento': '#F59E0B', 'Wishlist': '#EC4899', 'Arquivada': '#94A3B8' };

export function nightsCovered(t: Trip) {
  const total = Math.max(0, diffDays(t.start, t.end));
  let covered = 0;
  for (let i = 0; i < total; i++) { const n = addDays(t.start, i); if (t.stays.some(s => s.checkin <= n && n < s.checkout) || t.legs.some(l => l.date === n && l.arrDate && l.arrDate > n)) covered++; }
  return { total, covered };
}
export function tripCountries(t: Trip) { return [...new Set(t.cities.map(c => cityInfo(c)?.country).filter(Boolean) as string[])]; }
export const isDone = (t: Trip) => t.status === 'Concluída' || t.status === 'Arquivada';

export const CITY_CODE: Record<string, string> = { 'Rio': 'RIO', 'Londres': 'LON', 'Amsterdã': 'AMS', 'Bruxelas': 'BRU', 'Bruges': 'BRG', 'Milão': 'MIL', 'Lago di Como': 'COM', 'Lugano': 'LUG', 'Veneza': 'VCE', 'St. Moritz': 'SMV', 'Manchester': 'MAN', 'Edimburgo': 'EDI', 'Oxford': 'OXF', 'Madri': 'MAD', 'Paris': 'PAR', 'Roma': 'ROM', 'Costa Amalfitana': 'AMA' };
export const code = (c: string) => CITY_CODE[c] || norm(c).replace(/ /g, '').slice(0, 3).toUpperCase();

/** Cidades na ordem da viagem, com as datas em que aparecem no roteiro. */
export function cityRuns(t: Trip) {
  const out: { city: string; from: string; to: string }[] = [];
  t.days.filter(d => d.city && d.city !== 'Rio').forEach(d => {
    const last = out[out.length - 1];
    if (last && last.city === d.city) last.to = d.date; else out.push({ city: d.city, from: d.date, to: d.date });
  });
  return out;
}

function Hero({ t }: { t: Trip }) {
  const nav = useNavigate();
  const td = today();
  const live = t.start <= td && td <= t.end;
  const [pick, setPick] = useState<null | { city?: string }>(null);
  const nights = nightsCovered(t);
  const legsBooked = t.legs.filter(l => l.booked).length;
  const acts = t.days.reduce((a, d) => a + d.items.length, 0);
  const todayDay = t.days.find(d => d.date === td);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const nextItem = todayDay?.items.filter(x => x.time && !x.done && (toMin(x.time)! >= nowMin - 30)).sort((a, b) => a.time!.localeCompare(b.time!))[0];
  const runs = cityRuns(t);
  const dep = departure(t);
  const firstCity = runs[0]?.city || t.cities[0];
  return (
    <section className="pass">
      <CoverImg cover={t.cover} q={t.coverQuery || cityInfo(firstCity)?.q || t.name} className="pass-photo" width={1400}>
        <CoverButton onClick={() => setPick({})} />
      </CoverImg>
      <div className="pass-info">
        <span className="eyebrow">{live ? 'Viagem em andamento' : `Próximo embarque · ${fmtDM(t.start)}/${t.start.slice(0, 4)}`}</span>
        <h1>{t.name}</h1>
        <div className="pass-route"><span>{code(t.days.find(d => d.date === t.start)?.city || 'Rio')}</span><i aria-hidden="true" /><Plane size={18} /><i aria-hidden="true" /><span>{code(firstCity)}</span></div>
        {dep.label && <small className="mono muted">{dep.label}</small>}
        {!live && <LiveCountdown t={t} big />}
        {live && todayDay && (
          <div className="today-box">
            <b>Hoje · {longDate(td)}{todayDay.city ? ' · ' + todayDay.city : ''}</b>
            {nextItem ? <span>Próxima: <b>{nextItem.time} {nextItem.name}</b></span> : <span>{todayDay.items.length} lugares no roteiro de hoje</span>}
          </div>
        )}
        <div className="kv-status">
          <span className="row"><Plane size={16} />Passagens</span>{legsBooked ? <span className="tag ok"><CheckCircle2 size={14} />{legsBooked} {legsBooked === 1 ? 'comprada' : 'compradas'}</span> : <span className="tag warn"><CircleDashed size={14} />Pendente</span>}
          <span className="row"><BedDouble size={16} />Hospedagem</span>{nights.covered >= nights.total && nights.total ? <span className="tag ok"><CheckCircle2 size={14} />Todas as noites</span> : <span className="tag warn"><CircleDashed size={14} />{nights.total - nights.covered} de {nights.total} noites sem reserva</span>}
          <span className="row"><Ticket size={16} />Roteiro</span>{acts ? <span className="tag ok"><CheckCircle2 size={14} />{acts} lugares</span> : <Link className="tag link" to={`/viagem/${t.id}/roteiro`}><Sparkles size={14} />Começar a planejar</Link>}
        </div>
        <div className="row wrap">
          <button className="btn btn-primary" onClick={() => nav(`/viagem/${t.id}${live ? '/roteiro' : ''}`)}>{live ? 'Ver o dia de hoje' : 'Abrir planejamento'}<ArrowRight size={16} /></button>
          <Link className="btn" to={`/explorar?trip=${t.id}`}><Compass size={16} />Ideias de lugares</Link>
        </div>
      </div>
      <div className="city-strip">
        {runs.map(r => <CityTile key={r.city + r.from} trip={t} city={r.city} dates={r.from === r.to ? fmtDM(r.from) : `${fmtDM(r.from)} a ${fmtDM(r.to)}`} onCover={() => setPick({ city: r.city })} />)}
      </div>
      {pick && <CoverPicker trip={t} title={pick.city ? `Capa de ${pick.city}` : `Capa da ${t.name}`}
        q={pick.city ? (cityInfo(pick.city)?.q || pick.city) : (t.coverQuery || cityInfo(firstCity)?.q || t.name)}
        current={pick.city ? t.cityCovers?.[pick.city] : t.cover}
        onPick={c => updateTrip(t.id, tr => { if (pick.city) { tr.cityCovers = { ...(tr.cityCovers || {}) }; if (c) tr.cityCovers[pick.city] = c; else delete tr.cityCovers[pick.city]; } else { if (c) tr.cover = c; else delete tr.cover; } })}
        onClose={() => setPick(null)} />}
    </section>
  );
}

function Ideas({ t }: { t: Trip }) {
  const { status } = useMaps();
  const toast = useToast();
  const cities = t.cities.filter(c => cityInfo(c));
  const [city, setCity] = useState(cities[0] || '');
  const [type, setType] = useState('atracoes');
  const [res, setRes] = useState<FoundPlace[] | null>(null);
  const [busy, setBusy] = useState(false);
  const known = useMemo(() => new Set(t.days.flatMap(d => d.items.map(x => x.placeId || norm(x.name)))), [t]);
  useEffect(() => {
    const info = cityInfo(city);
    if (status !== 'ready' || !info) return;
    let live = true; setBusy(true); setRes(null);
    searchNearby({ lat: info.lat, lng: info.lng }, type, 4000)
      .then(r => { if (live) setRes(r.filter(p => !known.has(p.placeId || '') && !known.has(norm(p.name)))); })
      .catch(() => live && setRes([])).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [city, type, status, known]);
  if (!cities.length) return null;
  return (
    <section className="card pad stack">
      <div className="row wrap">
        <div><span className="eyebrow">Sugestões do Google Maps</span><h2>Ideias para a {t.name}</h2></div>
        <span className="sp" />
        <Link to={`/explorar?trip=${t.id}`} className="btn btn-sm">Explorar mais<ChevronRight size={15} /></Link>
      </div>
      <div className="chips-row scroll">{cities.map(c => <button key={c} className={'chip-btn' + (c === city ? ' on' : '')} onClick={() => setCity(c)}>{flag(cityInfo(c)!.country)} {c}</button>)}</div>
      <div className="chips-row scroll">{EXPLORE_TYPES.map(x => <button key={x.id} className={'chip-btn sm' + (x.id === type ? ' on' : '')} onClick={() => setType(x.id)}>{x.label}</button>)}</div>
      {status !== 'ready' && <p className="muted">Conecte o Google Maps em <Link to="/config">Configurações</Link> para receber sugestões com fotos e avaliações reais.</p>}
      {busy && <p className="row muted"><Loader2 className="spin" size={16} />Buscando lugares populares em {city}…</p>}
      {res && res.length === 0 && !busy && <p className="muted">Nenhuma sugestão nova nesta categoria.</p>}
      {res && res.length > 0 && <div className="idea-grid">{res.slice(0, 9).map(p => <IdeaCard key={p.placeId} p={p} toast={toast} trip={t} />)}</div>}
    </section>
  );
}

/** Lugar do roteiro mais perto de um ponto (para dizer "a 800 m do Borough Market"). */
export function nearestPlanned(t: Trip | undefined, g?: { lat: number; lng: number }) {
  if (!t || !g) return null;
  let best: { name: string; date: string; km: number } | null = null;
  t.days.forEach(d => d.items.forEach(i => { const c = i.geo || i.approx; if (!c || i.category === 'transporte') return; const km = distKm(g, c); if (km > 0.02 && (!best || km < best.km)) best = { name: i.name, date: d.date, km }; }));
  return best as { name: string; date: string; km: number } | null;
}

export function IdeaCard({ p, toast, trip }: { p: FoundPlace; toast: (m: string) => void; trip?: Trip }) {
  const [open, setOpen] = useState(false);
  const near = nearestPlanned(trip, p.geo);
  return (
    <div className="idea">
      <div className="idea-img">{p.photo ? <img src={p.photo} alt="" loading="lazy" /> : <MapPin />}
        {p.rating != null && <span className="idea-rate">★ {p.rating.toFixed(1)}</span>}
      </div>
      {!open ? (
        <div className="idea-b"><b>{p.name}</b><small className="muted">{p.type}{p.ratings ? ` · ${p.ratings.toLocaleString('pt-BR')} avaliações` : ''}</small>
          {near && near.km < 5 && <small className="near">📍 {fmtKm(near.km)} de {near.name} ({fmtDM(near.date)})</small>}
          <button className="btn btn-sm" onClick={() => setOpen(true)}>Adicionar ou salvar</button></div>
      ) : <div className="idea-b"><SuggestionRow p={p} toast={toast} /></div>}
    </div>
  );
}

export default function Home() {
  const db = useDB();
  const nav = useNavigate();
  const td = today();
  const trips = [...db.trips].sort((a, b) => b.start.localeCompare(a.start));
  const focus = trips.find(t => t.start <= td && td <= t.end && !isDone(t)) || [...trips].filter(t => t.start > td && !isDone(t)).sort((a, b) => a.start.localeCompare(b.start))[0];
  const [month, setMonth] = useState(focus ? focus.start : td);

  const done = trips.filter(t => t.status === 'Concluída');
  const countries = new Map<string, Trip[]>();
  trips.forEach(t => tripCountries(t).forEach(c => countries.set(c, [...(countries.get(c) || []), t])));
  const visitedCountries = new Set(done.flatMap(tripCountries));
  // Países e cidades visitados: viagens concluídas + "Onde já estive" + o Vaticano
  // (que aparece dentro de Roma no roteiro, mas conta como país). Países se juntam pelo código.
  const paises = new Map<string, { nome: string; de: Set<string> }>(); // código → nome e de onde veio
  const juntar = (cc: string, nome: string, de: string) => {
    const k = (cc || nome).toUpperCase(); if (!k) return;
    const e = paises.get(k) || { nome, de: new Set<string>() }; e.de.add(de); paises.set(k, e);
  };
  const cidades = new Map<string, { nome: string; cc: string; de: Set<string> }>();
  const juntarCidade = (nome: string, cc: string, de: string) => {
    const k = norm(nome); if (!k) return;
    const e = cidades.get(k) || { nome, cc, de: new Set<string>() }; e.de.add(de); cidades.set(k, e);
  };
  done.forEach(t => {
    tripCountries(t).forEach(c => juntar(countryCode(c), c, t.name));
    t.cities.forEach(c => juntarCidade(c, countryCode(cityInfo(c)?.country || ''), t.name));
    if (t.days.some(d => d.items.some(i => /vatic/i.test(i.name)))) { juntar('VA', 'Vaticano', t.name); juntarCidade('Cidade do Vaticano', 'VA', t.name); }
  });
  (db.visited || []).forEach(v => {
    const cc = (v.cc || countryCode(v.country) || '').toUpperCase();
    juntar(cc, v.country, 'Onde já estive' + (v.when ? ` (${v.when})` : ''));
    juntarCidade(v.name, cc, 'Onde já estive' + (v.when ? ` (${v.when})` : ''));
  });
  const nPaises = paises.size;
  const [lista, setLista] = useState<null | 'paises' | 'cidades'>(null);

  const marks: CalMark[] = [];
  trips.forEach((t, i) => { for (let d = t.start; d <= t.end; d = addDays(d, 1)) marks.push({ date: d, color: TRIP_COLORS[i % TRIP_COLORS.length] + '26', label: t.name, onClick: () => nav(`/viagem/${t.id}/roteiro?dia=${d}`) }); });

  const markers: MapMarker[] = [];
  const seenCity = new Set<string>();
  trips.forEach(t => t.cities.forEach(c => {
    const ci = cityInfo(c); if (!ci || seenCity.has(c)) return; seenCity.add(c);
    markers.push({ id: 'c:' + c, pos: { lat: ci.lat, lng: ci.lng }, title: `${c} · ${t.name}`, color: STATUS_COLOR[t.status] });
  }));
  db.places.filter(p => p.geo).forEach(p => markers.push({ id: 'p:' + p.id, pos: p.geo!, title: p.name, color: '#94A3B8', small: true }));

  return (
    <div className="stack-lg">
      <div className="dash">
        <div className="dash-main">
          <div className="o-hero">{focus ? <Hero t={focus} /> : (
          <section className="card pad stack"><span className="eyebrow">My travel world</span><h1>Para onde vamos agora?</h1><Link to="/viagens?nova=1" className="btn btn-primary" style={{ alignSelf: 'start' }}>Criar viagem</Link></section>
        )}</div>
        <section className="card map-card o-map">
          <div className="map-card-head"><div><span className="eyebrow">My travel map</span><h2>Onde já fomos e para onde vamos</h2></div>
            <div className="legend"><span><i style={{ background: STATUS_COLOR['Concluída'] }} />Visitado</span><span><i style={{ background: STATUS_COLOR['Planejamento'] }} />Planejado</span><span><i style={{ background: '#94A3B8' }} />Lugar salvo</span></div></div>
          <GMap markers={markers} cluster={db.places.length > 30} height={420} maxZoom={6} onSelect={id => {
            if (id.startsWith('c:')) { const c = id.slice(2); const t = trips.find(x => x.cities.includes(c)); if (t) nav(`/viagem/${t.id}/mapa`); }
            else nav('/lugares?p=' + id.slice(2));
          }} />
        </section>
        </div>
        <div className="dash-side">
          <div className="stats o-stats">
            <Link to="/viagens" className="card stat"><span>Viagens</span><b>{trips.length}</b><small>{trips.filter(t => !isDone(t)).length} em planejamento</small></Link>
            <button type="button" className="card stat stat-btn" onClick={() => setLista('paises')} title="Ver quais são"><span>Países visitados</span><b>{nPaises}</b><small>{[...paises.keys()].map(k => flagCC(k) || '🏳️').join(' ')}</small></button>
            <button type="button" className="card stat stat-btn" onClick={() => setLista('cidades')} title="Ver quais são"><span>Cidades visitadas</span><b>{cidades.size}</b><small>em {done.length} {done.length === 1 ? 'viagem' : 'viagens'}{(db.visited || []).length ? ' + Onde já estive' : ''}</small></button>
            <Link to="/lugares" className="card stat"><span>Lugares salvos</span><b>{db.places.length}</b><small>{db.places.length ? 'ver no mapa' : 'importar do Google'}</small></Link>
          </div>
          {focus && <div className="o-now"><NowCard t={focus} /></div>}
          <GoalsStrip />
          <div className="card pad o-cal"><MonthCalendar month={month} onMonth={setMonth} marks={marks} compact /></div>
        <section className="card pad o-countries">
          <h3>Países</h3>
          <div className="country-list">
            {[...countries.entries()].sort((a, b) => b[1].length - a[1].length).map(([c, ts]) => (
              <div key={c} className="country">
                <span className="flag">{flag(c) || '🏳️'}</span><span className="c-name">{c}<small>{visitedCountries.has(c) ? 'visitado' : 'planejado'}</small></span>
                <Link className="btn btn-sm" to={`/viagem/${ts[0].id}`}>{ts.length > 1 ? `${ts.length} viagens` : ts[0].name}<ChevronRight size={14} /></Link>
              </div>
            ))}
          </div>
        </section>
        </div>
      </div>

      {lista && (
        <div className="modal-wrap" onClick={() => setLista(null)}>
          <div className="modal card" onClick={e => e.stopPropagation()} role="dialog" aria-label={lista === 'paises' ? 'Países visitados' : 'Cidades visitadas'}>
            <div className="row"><h2>{lista === 'paises' ? `${nPaises} ${nPaises === 1 ? 'país visitado' : 'países visitados'}` : `${cidades.size} ${cidades.size === 1 ? 'cidade visitada' : 'cidades visitadas'}`}</h2><span className="sp" /><button type="button" className="btn btn-sm" onClick={() => setLista(null)}>Fechar</button></div>
            <ul className="visit-lista">
              {lista === 'paises'
                ? [...paises.entries()].sort((a, b) => a[1].nome.localeCompare(b[1].nome)).map(([k, e]) => (
                    <li key={k}><span className="vl-flag">{flagCC(k) || '🏳️'}</span><span><b>{e.nome}</b><small className="muted">{[...e.de].join(' · ')}</small></span></li>
                  ))
                : [...cidades.values()].sort((a, b) => a.nome.localeCompare(b.nome)).map(e => (
                    <li key={e.nome}><span className="vl-flag">{flagCC(e.cc) || '📍'}</span><span><b>{e.nome}</b><small className="muted">{[...e.de].join(' · ')}</small></span></li>
                  ))}
            </ul>
            <Link to="/mapa" className="btn btn-sm" style={{ alignSelf: 'start' }} onClick={() => setLista(null)}>Ver no mapa / adicionar lugar onde já estive</Link>
          </div>
        </div>
      )}

      {focus && <Ideas t={focus} />}

      <section className="stack">
        <div className="row"><h2>Minhas viagens</h2><span className="sp" /><Link className="btn btn-sm" to="/viagens?nova=1">+ Nova viagem</Link></div>
        <div className="trip-grid">{trips.map(t => <TripCard key={t.id} t={t} />)}</div>
      </section>
    </div>
  );
}

export function TripCard({ t }: { t: Trip }) {
  return (
    <Link to={`/viagem/${t.id}`} className="card trip-card">
      <CoverImg cover={t.cover} q={t.coverQuery || cityInfo(t.cities[0])?.q || t.cities[0] || t.name} className="trip-card-img" width={800}>
        <span className="status-pill" style={{ background: STATUS_COLOR[t.status] }}>{t.status}</span>
      </CoverImg>
      <div className="trip-card-b">
        <b>{t.name}</b>
        <small className="muted">{t.cities.slice(0, 5).join(' · ')}{t.cities.length > 5 ? ` +${t.cities.length - 5}` : ''}</small>
        <small className="muted">{fmtRange(t.start, t.end)}</small>
      </div>
    </Link>
  );
}

/** Câmbio do dia e tempo agora nas cidades da próxima viagem. */
function WxLine({ city }: { city: string }) {
  const ci = cityInfo(city);
  const wx = useWeather(ci?.lat, ci?.lng);
  if (!ci) return null;
  const [ico, lbl] = wx ? wxLabel(wx.code, wx.day) : ['', ''];
  return <li><span>{city}</span><span title={lbl}>{wx ? `${ico} ${wx.temp}°C` : '…'}</span></li>;
}

function NowCard({ t }: { t: Trip }) {
  const fx = useFx();
  const [v, setV] = useState('10');
  const [c, setC] = useState<Cur>('EUR');
  const n = parseFloat(v.replace(',', '.')) || 0;
  const cities = [...new Set(cityRuns(t).map(r => r.city))];
  return (
    <div className="card pad now-card">
      <div className="row"><h3>Câmbio hoje</h3><span className="sp" />{fx && <FxStamp fx={fx} />}</div>
      {fx ? <div className="fx-row">{(['EUR', 'GBP', 'CHF'] as Cur[]).map(k => <div key={k}><small>{SYM[k]} 1</small><b>R$ {fx.brl[k].toFixed(2).replace('.', ',')}</b></div>)}</div>
        : <p className="muted small">Buscando a cotação…</p>}
      {fx && <div className="fx-conv">
        <input inputMode="decimal" value={v} onChange={e => setV(e.target.value)} aria-label="Valor para converter" />
        <select value={c} onChange={e => setC(e.target.value as Cur)} aria-label="Moeda">{CURS.filter(x => x !== 'BRL').map(x => <option key={x} value={x}>{x}</option>)}</select>
        <span>= <b>{brl(n * fx.brl[c])}</b></span>
      </div>}
      <small className="muted">{fx?.live ? 'Dólar comercial em tempo real, atualiza a cada 5 minutos com o app aberto.' : 'Taxa de referência do Banco Central Europeu.'} No cartão, na Wise e nas casas de câmbio o valor é mais alto.</small>
      <h3 style={{ marginTop: 10 }}>Tempo agora</h3>
      <ul className="wx-list">{cities.map(ci => <WxLine key={ci} city={ci} />)}</ul>
    </div>
  );
}

function GoalsStrip() {
  const db = useDB();
  const fx = useFx();
  const gs = (db.goals || []).filter(g => !g.done);
  if (!gs.length) return null;
  const hits = gs.map(g => ({ g, c: fxCheck(g, fx) })).filter(x => x.c?.hit);
  const nm: Record<string, string> = { EUR: 'Euro', GBP: 'Libra', USD: 'Dólar', CHF: 'Franco' };
  return (
    <Link to="/metas" className="card pad goals-strip o-stats">
      {hits.map(({ g, c }) => <div key={g.id} className="fx-alert">💶 <b>{nm[g.fx!.cur]} a R$ {c!.now.toFixed(2).replace('.', ',')}</b>, abaixo do alvo de R$ {g.fx!.target!.toFixed(2).replace('.', ',')} ({g.title}). Bom momento para comprar.</div>)}
      <span className="eyebrow">Juntando dinheiro</span>
      {gs.slice(0, 3).map(g => { const s = goalStats(g); return (
        <div key={g.id} className="goal-mini">
          <div className="row"><span>{g.emoji || '✈️'}</span><b className="small">{g.title}</b><span className="sp" /><small className="muted">{Math.floor(s.pct)}%</small></div>
          <div className="bar sm goal-bar"><i style={{ width: s.pct + '%' }} /></div>
        </div>
      ); })}
    </Link>
  );
}
