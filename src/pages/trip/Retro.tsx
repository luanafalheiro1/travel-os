import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Pause, Play, X } from 'lucide-react';
import { useDB } from '../../lib/store';
import { cityInfo, flag } from '../../data/cities';
import { diffDays, distKm, fmtDM, fmtRange, today } from '../../lib/util';
import type { Trip } from '../../types';
import { LocalPhoto } from '../../components/bits';
import { CoverImg } from '../../components/trip-ui';
import { MemTile, Viewer } from '../Memories';
import { cityRuns, tripCountries } from '../Home';
import { inBRL } from './Finance';
import { useFx } from '../../lib/fx';

/** Retrospectiva da viagem: números, cidades, fotos favoritas e trechos do diário. */
export default function Retro({ t }: { t: Trip }) {
  const db = useDB();
  const [view, setView] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const photos = db.photos.filter(p => p.trip === t.id).sort((a, b) => a.day.localeCompare(b.day) || a.ts - b.ts);
  const favs = photos.filter(p => p.fav);
  const best = favs.length ? favs : photos.slice(0, 12);
  const runs = cityRuns(t);
  const seq = [t.days[0]?.city, ...runs.map(r => r.city), t.days[t.days.length - 1]?.city].map(c => c && cityInfo(c)).filter(Boolean) as { lat: number; lng: number }[];
  let km = 0; for (let k = 1; k < seq.length; k++) km += distKm(seq[k - 1], seq[k]);
  const items = t.days.flatMap(d => d.items);
  const visited = items.filter(i => i.done).length;
  const journal = t.days.filter(d => t.journal[d.date]?.trim()).map(d => ({ d, text: t.journal[d.date].trim() }));
  const past = t.end < today();
  const countries = tripCountries(t);
  const nights = Math.max(0, diffDays(t.start, t.end));
  const fx = useFx();
  const spent = t.finance ? t.finance.expenses.reduce((a, e) => a + inBRL(e, t.finance!, fx).v, 0) : 0;

  return (
    <div className="stack-lg">
      <section className="retro-hero">
        <CoverImg cover={t.cover} q={t.coverQuery || cityInfo(t.cities[0])?.q || t.name} className="retro-img" width={1400} />
        <div className="retro-in">
          <span className="eyebrow">{past ? 'Retrospectiva' : 'Prévia da retrospectiva'}</span>
          <h2>{t.name}</h2>
          <p>{fmtRange(t.start, t.end)}</p>
          {best.length > 0 && <button className="btn btn-primary" onClick={() => setShow(true)}><Play size={16} />Assistir às memórias</button>}
        </div>
      </section>
      {!past && <p className="note-box small">A viagem ainda não aconteceu. Durante e depois dela, as fotos, os lugares marcados como feitos e o diário completam esta página.</p>}

      <div className="retro-stats">
        <div><b>{diffDays(t.start, t.end) + 1}</b><small>dias</small></div>
        <div><b>{nights}</b><small>noites</small></div>
        <div><b>{runs.length}</b><small>cidades</small></div>
        <div><b>{countries.length}</b><small>{countries.map(flag).join(' ') || 'países'}</small></div>
        <div><b>{Math.round(km).toLocaleString('pt-BR')}</b><small>km percorridos (em linha reta, ida e volta incluídas)</small></div>
        <div><b>{past ? visited : items.length}</b><small>{past ? 'lugares visitados' : 'lugares no roteiro'}</small></div>
        <div><b>{photos.length}</b><small>fotos</small></div>
        <div><b>{favs.length}</b><small>favoritas</small></div>
        {spent > 0 && <div><b>{(spent / 1000).toFixed(1).replace('.', ',')} mil</b><small>reais {past ? 'gastos' : 'previstos'} (Financeiro)</small></div>}
      </div>

      <section className="stack-sm">
        <h3>Por onde passamos</h3>
        <div className="retro-route">
          {runs.map((r, i) => {
            const n = photos.filter(p => p.day >= r.from && p.day <= r.to).length;
            const placeCount = t.days.filter(d => d.date >= r.from && d.date <= r.to).reduce((a, d) => a + d.items.length, 0);
            return (
              <div key={r.city + r.from} className="retro-stop">
                <span className="retro-dot">{i + 1}</span>
                <div><b>{r.city}</b><small className="muted">{r.from === r.to ? fmtDM(r.from) : `${fmtDM(r.from)} a ${fmtDM(r.to)}`} · {placeCount} lugares{n ? ` · ${n} fotos` : ''}</small></div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack-sm">
        <div className="row"><h3 className="row"><Heart size={18} />{favs.length ? 'Memórias favoritas' : 'Algumas fotos'}</h3><span className="sp" /><Link className="btn btn-sm" to="/memorias">Todas as memórias</Link></div>
        {best.length ? <div className="mem-grid">{best.map(p => <MemTile key={p.id} p={p} onOpen={() => setView(p.id)} />)}</div>
          : <p className="muted">Ainda não há fotos desta viagem. Adicione em Memórias ou na aba Diário e fotos.</p>}
      </section>

      {journal.length > 0 && (
        <section className="stack-sm">
          <h3>Do diário</h3>
          <div className="retro-quotes">{journal.slice(0, 6).map(({ d, text }) => (
            <blockquote key={d.date}><p>{text.length > 260 ? text.slice(0, 260) + '…' : text}</p><small className="mono">{fmtDM(d.date)}{d.city ? ' · ' + d.city : ''}</small></blockquote>
          ))}</div>
        </section>
      )}
      {view && <Viewer list={best} id={view} onMove={setView} onClose={() => setView(null)} />}
      {show && <Slideshow ids={best.map(p => ({ id: p.id, caption: p.caption, day: p.day }))} onClose={() => setShow(false)} title={t.name} />}
    </div>
  );
}

function Slideshow({ ids, onClose, title }: { ids: { id: string; caption: string; day: string }[]; onClose: () => void; title: string }) {
  const [k, setK] = useState(0);
  const [play, setPlay] = useState(true);
  useEffect(() => { if (!play) return; const h = setInterval(() => setK(x => (x + 1) % ids.length), 3500); return () => clearInterval(h); }, [play, ids.length]);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  const p = ids[k];
  return (
    <div className="slideshow" role="dialog" aria-label={`Memórias de ${title}`}>
      <LocalPhoto key={p.id} id={p.id} alt={p.caption} className="ss-img" />
      <div className="ss-bar">
        <div><b>{title}</b><small>{fmtDM(p.day)}{p.caption ? ' · ' + p.caption : ''}</small></div>
        <span className="sp" />
        <small className="mono">{k + 1}/{ids.length}</small>
        <button className="icon-btn" onClick={() => setPlay(!play)} aria-label={play ? 'Pausar' : 'Continuar'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
      </div>
      <div className="ss-progress"><i style={{ width: `${((k + 1) / ids.length) * 100}%` }} /></div>
    </div>
  );
}
