import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { useDB } from '../../lib/store';
import { norm } from '../../lib/util';
import type { Day, Item, Leg, Stay, Trip } from '../../types';
import { ART, look, sameCity, Wordmark } from './pdfArt';

/* PDF do roteiro no estilo do caderno da viagem: a viagem inteira ou só um lugar.
   Nunca entram números de reserva, valores pagos, caução, documentos ou finanças. */

type Opt = 'times' | 'notes' | 'prices' | 'stays' | 'eats' | 'tips' | 'before';
const OPTS: [Opt, string][] = [['times', 'Horários'], ['notes', 'Observações'], ['prices', 'Preço dos ingressos'], ['stays', 'Hospedagem'], ['eats', 'Onde comer'], ['tips', 'Dicas'], ['before', 'Antes de ir (só na viagem inteira)']];
const DEF: Record<Opt, boolean> = { times: true, notes: true, prices: true, stays: true, eats: true, tips: true, before: true };

const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const wd = (d: string) => WD[new Date(d + 'T12:00:00').getDay()];
const addDay = (d: string, n: number) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const nights = (a: string, b: string) => Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5);
/** do quarto de hotel só sai o que ajuda a chegar: endereço e horários */
const SAFE = /endere|check|entrada|sa[ií]da|chegada|partida|como chegar|transporte|aten[cç][aã]o|fica/i;
const UNSAFE = /valor|pre[cç]o|cau[cç][aã]o|cancel|reserva|c[oó]digo|pin|confirma|cart[aã]o|pago/i;

interface Section { city: string; start: string; end: string; days: Day[] }
function sections(t: Trip): Section[] {
  const out: Section[] = [];
  [...t.days].sort((a, b) => a.date.localeCompare(b.date)).forEach(d => {
    const last = out[out.length - 1];
    if (last && last.city === d.city) { last.days.push(d); last.end = d.date; } else out.push({ city: d.city, start: d.date, end: d.date, days: [d] });
  });
  return out;
}
const mentions = (place: string, city: string) => { const p = norm(place); return [city, ...(look(city).aka || [])].some(c => p.includes(norm(c))); };

export default function TripPdf() {
  const { id = '' } = useParams();
  const db = useDB();
  const t = db.trips.find(x => x.id === id);
  const [o, setO] = useState(DEF);
  const secs = useMemo(() => (t ? sections(t) : []), [t]);
  const [pick, setPick] = useState<string>('all');
  if (!t) return <p className="muted">Viagem não encontrada.</p>;
  const shown = pick === 'all' ? secs : secs.filter(s => s.city + s.start === pick);
  const label = pick === 'all' ? 'a viagem inteira' : shown[0]?.city;
  return (
    <div className="rp-page">
      <div className="pdf-bar no-print">
        <Link className="btn btn-sm btn-ghost" to={`/viagem/${t.id}/roteiro`}><ArrowLeft size={15} />Voltar</Link>
        <button className="btn btn-primary" onClick={() => { document.title = `${t.name} ${pick === 'all' ? '' : '· ' + label}`.trim(); window.print(); }}><Download size={16} />Salvar PDF</button>
        <div className="rp-pick">
          <b className="small">O que entra no PDF</b>
          <div className="row wrap" style={{ gap: 6 }}>
            <button className={'chip-btn' + (pick === 'all' ? ' on' : '')} onClick={() => setPick('all')}>Viagem inteira</button>
            {secs.map(s => <button key={s.city + s.start} className={'chip-btn' + (pick === s.city + s.start ? ' on' : '')} onClick={() => setPick(s.city + s.start)}>{s.city} <small className="muted">{dm(s.start)}{s.end !== s.start ? '–' + dm(s.end) : ''}</small></button>)}
          </div>
        </div>
        <div className="pdf-opts">{OPTS.map(([k, l]) => <label key={k} className="chip-btn"><input type="checkbox" checked={o[k]} onChange={e => setO({ ...o, [k]: e.target.checked })} />{l}</label>)}</div>
        <p className="muted small" style={{ margin: 0, flexBasis: '100%' }}>No iPhone: Salvar PDF, depois Compartilhar e Salvar em Arquivos ou mandar pelo WhatsApp. Números de reserva, valores pagos e documentos nunca entram.</p>
      </div>

      <div className="rp">
        {pick === 'all' && <Cover t={t} secs={secs} />}
        {pick === 'all' && o.before && <Before t={t} />}
        {shown.map(s => <CitySection key={s.city + s.start} t={t} s={s} o={o} />)}
      </div>
    </div>
  );
}

function Cover({ t, secs }: { t: Trip; secs: Section[] }) {
  const y = t.start.slice(0, 4);
  return (
    <section className="rp-sheet rp-cover">
      <div className="rp-cover-art">{['plane', 'heart', 'sun'].map(k => { const A = ART[k]; return <A key={k} size={46} />; })}</div>
      <p className="rp-eyebrow">Roteiro de viagem</p>
      <h1 className="rp-cover-t">{t.name}</h1>
      <p className="rp-cover-d">{+t.start.slice(8)} de {MO[+t.start.slice(5, 7) - 1]} a {+t.end.slice(8)} de {MO[+t.end.slice(5, 7) - 1]} de {y} · {nights(t.start, t.end)} noites</p>
      <div className="rp-route">
        {secs.filter(s => s.city !== 'Rio').map((s, i) => { const L = look(s.city); const A = ART[L.icons[0]] || ART.heart; return (
          <div key={i} className="rp-stop" style={{ background: L.soft }}><A size={30} /><b style={{ color: L.accent }}>{s.city}</b><small>{dm(s.start)}{s.end !== s.start ? ' a ' + dm(s.end) : ''}</small></div>); })}
      </div>
      {t.budget && <p className="rp-cover-b"><b>Para gastar:</b> {t.budget}</p>}
    </section>
  );
}

function Before({ t }: { t: Trip }) {
  const legs = [...t.legs].sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || '')));
  return (
    <section className="rp-sheet">
      <h2 className="rp-h2">Antes de ir</h2>
      <div className="rp-cols">
        {/* só o que ainda falta fazer: o que já foi marcado não entra */}
        {t.checklist.map(g => ({ ...g, items: g.items.filter(i => !i.done) })).filter(g => g.items.length).map(g => (
          <div key={g.id} className="rp-card"><h3>{g.title}</h3><ul className="rp-check">{g.items.map(i => <li key={i.id}>{i.text}</li>)}</ul></div>
        ))}
        {t.apps?.length > 0 && <div className="rp-card"><h3>Aplicativos</h3><ul className="rp-list">{t.apps.map(([a, b]) => <li key={a}><b>{a}</b>{b ? ` · ${b}` : ''}</li>)}</ul></div>}
      </div>
      <h2 className="rp-h2" style={{ marginTop: 14 }}>Transportes</h2>
      <div className="rp-card"><div className="rp-legs">{legs.map(l => <LegRow key={l.id} l={l} />)}</div></div>
    </section>
  );
}

function LegRow({ l }: { l: Leg }) {
  return <div className="rp-leg"><i>{l.mode}</i><span><b>{l.from} → {l.to}</b> · {dm(l.date)}{l.dep ? ` · ${l.dep}${l.arr ? ' → ' + l.arr : ''}` : ''}</span></div>;
}

function CitySection({ t, s, o }: { t: Trip; s: Section; o: Record<Opt, boolean> }) {
  const L = look(s.city);
  const stays: Stay[] = o.stays ? t.stays.filter(x => (x.checkin <= s.end && x.checkout > s.start) && (sameCity(s.city, x.city) || x.checkin >= s.start)) : [];
  const legs = t.legs.filter(l => l.date >= s.start && l.date <= addDay(s.end, 1) && (mentions(l.from, s.city) || mentions(l.to, s.city)))
    .sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || '')));
  const eats = o.eats ? (t.eats || []).filter(e => sameCity(s.city, e.city)).map(e => {
    const v = Object.values(e.votes || {}); const p = e.prio || (v.includes('love') ? 'must' : v.includes('up') ? 'want' : v.includes('down') ? 'meh' : null); return { e, p };
  }).filter(x => x.p !== 'meh').sort((a, b) => (a.p === 'must' ? 0 : 1) - (b.p === 'must' ? 0 : 1)) : [];
  const tips = o.tips ? t.tips.filter(g => sameCity(s.city, g.city)) : [];
  const n = nights(s.start, addDay(s.end, 1));
  const EatIc = ART[L.eat] || ART.gelato;
  return (
    <section className={'rp-sheet rp-city' + (s.days.length === 1 && s.days[0].items.length <= 6 ? ' rp-small' : '')} style={{ ['--acc' as string]: L.accent, ['--soft' as string]: L.soft }}>
      <Wordmark city={s.city} />
      <p className="rp-sub">{dm(s.start)}{s.end !== s.start ? ` a ${dm(s.end)}` : ''} · {s.days.length} {s.days.length === 1 ? 'dia' : 'dias'}{n > 0 && stays.length ? ` · ${n} ${n === 1 ? 'noite' : 'noites'}` : ''}</p>

      {(stays.length > 0 || legs.length > 0) && <div className="rp-row">
        {stays.length > 0 && <div className="rp-card"><h3><ART.sun size={20} />Onde vamos ficar</h3>
          {stays.map(x => <div key={x.id} className="rp-stay"><b>{x.name}</b><span className="muted">{dm(x.checkin)} a {dm(x.checkout)} · {nights(x.checkin, x.checkout)} {nights(x.checkin, x.checkout) === 1 ? 'noite' : 'noites'}</span>
            <dl>{x.info.filter(([k]) => SAFE.test(k) && !UNSAFE.test(k)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>)}
        </div>}
        {legs.length > 0 && <div className="rp-card"><h3><ART.boat size={22} />Como chegar e sair</h3><div className="rp-legs">{legs.map(l => <LegRow key={l.id} l={l} />)}</div></div>}
      </div>}

      {s.days.map((d, i) => <DayBlock key={d.date} d={d} n={i + 1} o={o} />)}

      {(eats.length > 0 || tips.length > 0) && <div className="rp-row rp-end">
        {eats.length > 0 && <div className="rp-card"><h3><EatIc size={20} />Onde comer em {s.city}</h3>
          <ul className="rp-list">{eats.map(({ e, p }) => <li key={e.id}><b>{e.name}</b>{p === 'must' && <span className="rp-must">precisamos ir</span>}{o.notes && e.note ? <small> · {e.note}</small> : null}</li>)}</ul></div>}
        {tips.map(g => <div key={g.title} className="rp-card"><h3><ART.heart size={18} />{g.title}</h3><ul className="rp-list">{g.items.map((x, k) => <li key={k}>{x}</li>)}</ul></div>)}
      </div>}
    </section>
  );
}

function costChip(c?: string) {
  if (!c) return null;
  const free = /gr[aá]tis|gratuit|free/i.test(c);
  return <span className={'rp-chip ' + (free ? 'free' : 'paid')}>{free ? 'Gratuito' : c}</span>;
}

function DayBlock({ d, n, o }: { d: Day; n: number; o: Record<Opt, boolean> }) {
  // comida sem horário vai para o quadro "onde comer" do dia; o resto vira a linha do tempo
  const food = d.items.filter(i => i.category === 'comida' && !i.time);
  const line = d.items.filter(i => !food.includes(i));
  const row = (i: Item, k: number) => (
    <li key={i.id} data-n={k + 1}>
      {o.times && i.time && <span className="rp-time">{i.time}</span>}<b>{i.name}</b>{o.prices && costChip(i.cost)}
      {o.notes && i.note && <p>{i.note}</p>}
    </li>
  );
  return (
    <div className="rp-day">
      <div className="rp-dayh"><div className="rp-badge">{dm(d.date)}<small>{wd(d.date)}</small></div>
        <div><h2>{n}º dia{d.title ? ` · ${d.title}` : ''}</h2>{o.notes && d.note && <p>{d.note}</p>}</div></div>
      <div className={'rp-daygrid' + (food.length ? '' : ' solo')}>
        {line.length > 0 && <div className="rp-card"><ol className={'rp-tl' + (line.length > 7 && !food.length ? ' two' : '')}>{line.map(row)}</ol></div>}
        {food.length > 0 && <div className="rp-card rp-food"><h3><ART.gelato size={16} />Onde comer</h3><ul className="rp-list">{food.map(i => <li key={i.id}><b>{i.name}</b>{o.notes && i.note ? <small><br />{i.note}</small> : null}</li>)}</ul></div>}
      </div>
    </div>
  );
}
