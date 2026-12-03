import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, MapPin, Navigation, Share2 } from 'lucide-react';
import { fetchGuide, type GuideData, type GuidePlace } from '../lib/guide';
import { ensureMaps, setGuideMapsKey } from '../lib/gmaps';
import { CoverImg } from '../components/trip-ui';
import { GPhoto } from '../components/bits';
import { gmPlace } from '../lib/util';

/* Guia público da viagem: página bonita para compartilhar e salvar em PDF. */

const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pd = (s: string) => new Date(s + 'T12:00');
const dm = (s: string) => `${pd(s).getDate()} de ${MO[pd(s).getMonth()]}`;
const range = (a: string, b: string) => { const x = pd(a), y = pd(b); return x.getMonth() === y.getMonth() ? `${x.getDate()} a ${y.getDate()} de ${MO[y.getMonth()]} de ${y.getFullYear()}` : `${dm(a)} a ${dm(b)} de ${y.getFullYear()}`; };
const nDays = (a: string, b: string) => Math.round((pd(b).getTime() - pd(a).getTime()) / 864e5) + 1;
const mode = (m: string) => (/trem|eurostar/i.test(m) ? '🚆' : /ônibus/i.test(m) ? '🚌' : /ferry|barco/i.test(m) ? '⛴️' : /carro|transfer/i.test(m) ? '🚗' : '✈️');
const placeLink = (p: GuidePlace) => p.q ? gmPlace(p.q, p.placeId) : p.lat != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : null;
const dayRoute = (items: GuidePlace[]) => {
  const pts = items.filter(i => i.q || i.lat != null).map(i => i.lat != null ? `${i.lat},${i.lng}` : i.q!);
  if (pts.length < 2) return null;
  const e = encodeURIComponent;
  return `https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${e(pts[0])}&destination=${e(pts[pts.length - 1])}${pts.length > 2 ? '&waypoints=' + e(pts.slice(1, -1).slice(0, 8).join('|')) : ''}`;
};

export default function Guide() {
  const { gid = '' } = useParams();
  const [g, setG] = useState<GuideData | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  useEffect(() => {
    fetchGuide(gid).then(d => { if (!d) { setState('missing'); return; } setG(d); setState('ok'); document.title = d.title + ' · guia de viagem'; if (d.k) { setGuideMapsKey(d.k); ensureMaps().catch(() => {}); } })
      .catch(() => setState('error'));
  }, [gid]);

  if (state === 'loading') return <div className="guide-msg">Carregando o guia…</div>;
  if (state !== 'ok' || !g) return <div className="guide-msg"><h1>Guia não encontrado</h1><p>O link pode ter sido desativado por quem publicou.</p></div>;
  return <GuideView g={g} />;
}

/** O guia em si: usado no link público e no PDF do roteiro (photos = foto de cada lugar). */
export function GuideView({ g, photos, shareUrl, top }: { g: GuideData; photos?: boolean; shareUrl?: string | null; top?: React.ReactNode }) {
  // dias agrupados por cidade, na ordem da viagem
  const runs = useMemo(() => {
    const out: { city: string; days: GuideData['days'] }[] = [];
    g.days.forEach(d => { const last = out[out.length - 1]; if (last && last.city === d.city) last.days.push(d); else out.push({ city: d.city, days: [d] }); });
    return out.filter(r => r.city);
  }, [g]);


  const share = async () => {
    const url = shareUrl || location.href;
    try { if (navigator.share) { await navigator.share({ title: g.title, text: `Nosso roteiro: ${g.title}`, url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); alert('Link copiado.'); } catch { prompt('Copie o link:', url); }
  };
  const stayIn = (c: string, days: GuideData['days']) => (g.stays || []).filter(s => s.city === c && s.checkin <= days[days.length - 1].date && s.checkout > days[0].date);
  const eatsIn = (c: string) => (g.eats || []).filter(e => e.city === c).sort((a, b) => Number(!!b.love) - Number(!!a.love));
  const tipsIn = (c: string) => (g.tips || []).filter(t => t.city === c && t.items.length);
  const otherTips = (g.tips || []).filter(t => t.items.length && !runs.some(r => r.city === t.city));
  const legOn = (date: string) => g.legs.filter(l => l.date === date);

  return (
    <article className="guide">
      {top}
      <header className="guide-hero">
        <CoverImg q={g.cover} className="guide-cover" width={1600} />
        <div className="guide-shade" />
        <div className="guide-hero-in">
          <span className="guide-kicker">Guia de viagem</span>
          <h1>{g.title}</h1>
          <p>{range(g.start, g.end)} · {nDays(g.start, g.end)} dias</p>
          <p className="guide-cities">{g.cities.join('  ·  ')}</p>
          {g.by && <p className="guide-by">por {g.by}</p>}
        </div>
        <div className="guide-actions no-print">
          <button className="btn" onClick={() => window.print()}><Download size={16} />Salvar em PDF</button>
          {shareUrl !== null && <button className="btn btn-primary" onClick={share}><Share2 size={16} />Compartilhar link</button>}
        </div>
      </header>

      {g.description && <p className="guide-intro">{g.description}</p>}

      <nav className="guide-route" aria-label="Roteiro">
        {runs.map((r, i) => (
          <a key={i} href={`#c${i}`} onClick={e => { e.preventDefault(); document.getElementById('c' + i)?.scrollIntoView({ behavior: 'smooth' }); }}>
            <b>{r.city}</b><small>{r.days.length === 1 ? dm(r.days[0].date) : `${pd(r.days[0].date).getDate()} a ${dm(r.days[r.days.length - 1].date)}`}</small>
          </a>
        ))}
      </nav>

      {runs.map((r, i) => (
        <section key={i} id={'c' + i} className="guide-city">
          <div className="guide-city-head">
            <CoverImg q={g.cityQ[r.city] || r.city} className="guide-city-img" width={1200} />
            <div className="guide-city-t"><span>{String(i + 1).padStart(2, '0')}</span><h2>{r.city}</h2><small>{r.days.length} {r.days.length === 1 ? 'dia' : 'dias'}</small></div>
          </div>

          {stayIn(r.city, r.days).map((s, k) => (
            <p key={k} className="guide-stay">🏨 <b>Onde ficamos:</b> {s.q ? <a href={gmPlace(s.q)} target="_blank" rel="noopener">{s.name}</a> : s.name} <span className="muted">· {dm(s.checkin)} a {dm(s.checkout)}</span></p>
          ))}

          {r.days.map(d => {
            const route = dayRoute(d.items);
            return (
              <div key={d.date} className="guide-day">
                <div className="guide-day-h">
                  <div><b>{WD[pd(d.date).getDay()].replace(/^./, c => c.toUpperCase())}, {dm(d.date)}</b>{d.title && <span> · {d.title}</span>}</div>
                  {route && <a className="no-print small" href={route} target="_blank" rel="noopener"><Navigation size={13} />Rota do dia</a>}
                </div>
                {legOn(d.date).map((l, k) => <p key={k} className="guide-leg">{mode(l.mode)} {l.from} → {l.to}{l.dep ? ` · ${l.dep}` : ''}{l.arr ? ` – ${l.arr}` : ''}</p>)}
                {d.note && <p className="guide-note">{d.note}</p>}
                {d.items.length > 0 && (
                  <ol className="guide-items">
                    {d.items.map((it, k) => { const href = placeLink(it); return (
                      <li key={k} className={photos && it.q ? 'with-ph' : undefined}>
                        {it.time ? <span className="guide-time">{it.time}</span> : <span className="guide-dot" />}
                        <div>
                          {href ? <a href={href} target="_blank" rel="noopener">{it.name}</a> : <b>{it.name}</b>}
                          {it.note && <p>{it.note}</p>}
                        </div>
                        {photos && it.q && <GPhoto q={it.q} className="guide-ph" width={360} />}
                      </li>
                    ); })}
                  </ol>
                )}
                {!d.items.length && !d.note && !legOn(d.date).length && <p className="muted small">Dia livre.</p>}
              </div>
            );
          })}

          {eatsIn(r.city).length > 0 && (
            <div className="guide-box">
              <h3>Onde comer em {r.city}</h3>
              <ul>{eatsIn(r.city).map((e, k) => <li key={k}>{e.love ? '🔥 ' : '😋 '}{e.q ? <a href={gmPlace(e.q)} target="_blank" rel="noopener">{e.name}</a> : e.name}{e.note ? <span className="muted"> · {e.note}</span> : ''}</li>)}</ul>
            </div>
          )}
          {tipsIn(r.city).map((t, k) => (
            <div key={k} className="guide-box"><h3>{t.title}</h3><ul>{t.items.map((x, j) => <li key={j}>{x}</li>)}</ul></div>
          ))}
        </section>
      ))}

      {otherTips.length > 0 && (
        <section className="guide-city">
          <h2 className="guide-h2">Dicas gerais</h2>
          {otherTips.map((t, k) => <div key={k} className="guide-box"><h3>{t.title}</h3><ul>{t.items.map((x, j) => <li key={j}>{x}</li>)}</ul></div>)}
        </section>
      )}

      <footer className="guide-foot"><MapPin size={14} />Roteiro feito no Pelu Mundo · atualizado em {new Date(g.at).toLocaleDateString('pt-BR')}</footer>
    </article>
  );
}
