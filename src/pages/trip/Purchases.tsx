import { useState } from 'react';
import { CheckCircle2, ExternalLink, MessageCircle, Plus, Search, Send, Ticket, TrainFront, TrendingDown, TrendingUp, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GPhoto } from '../../components/bits';
import { useMe } from '../../lib/me';
import { updateTrip } from '../../lib/store';
import { CURS, SYM, brl, money, toBRL, useFx, type Cur } from '../../lib/fx';
import FxStamp from '../../components/FxStamp';
import { cls, fmtDM, norm, today, uid } from '../../lib/util';
import type { Purchase, PricePoint, Trip } from '../../types';
import { ConfirmDelete } from './Tabs';
import { useToast } from '../../App';

const SITES = { passeio: ['GetYourGuide', 'Site oficial', 'Civitatis', 'Tiqets', 'Outro'], transporte: ['Omio', 'Trainline', 'Site da empresa', 'Outro'] };
const GROUPS = [
  { kind: 'passeio' as const, title: 'Passeios e ingressos', icon: Ticket, hint: 'GetYourGuide ou site oficial' },
  { kind: 'transporte' as const, title: 'Trens, ônibus e barcos', icon: TrainFront, hint: 'Omio ou site da empresa' },
];

/** Busca já pronta no site, para não ter que digitar de novo. */
function searchLink(p: Purchase, site?: string) {
  const q = encodeURIComponent(p.name + (p.city ? ' ' + p.city : ''));
  if (site === 'GetYourGuide') return `https://www.getyourguide.com/s/?q=${q}`;
  if (site === 'Omio') return 'https://www.omio.com.br/';
  if (site === 'Trainline') return 'https://www.thetrainline.com/';
  if (site === 'Civitatis') return `https://www.civitatis.com/pt/busca/?q=${q}`;
  if (site === 'Tiqets') return `https://www.tiqets.com/pt/search?q=${q}`;
  return `https://www.google.com/search?q=${q}+site+oficial+ingressos`;
}

/** Páginas oficiais de venda conferidas (dez/2026). A chave é um pedaço do nome do passeio. */
const OFFICIAL: [string, string][] = [
  ['anne frank', 'https://www.annefrank.org/en/museum/tickets/'],
  ['van gogh', 'https://www.vangoghmuseum.nl/en/visit/tickets'],
  ['heineken', 'https://www.heinekenexperience.com/en/'],
  ['keukenhof', 'https://keukenhof.nl/en/tickets-info'],
  ['san marco', 'https://tickets.basilicasanmarco.it/en/'],
  ['west end', 'https://officiallondontheatre.com/shows/'],
];
const RESELLER = /getyourguide|civitatis|tiqets|viator|klook|headout|musement/i;
/** nome limpo para busca: sem o que está entre parênteses */
const qName = (p: Purchase) => p.name.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
function officialLink(p: Purchase): { url: string; known: boolean } {
  const n = norm(p.name);
  const hit = OFFICIAL.find(([k]) => n.includes(k));
  if (hit) return { url: hit[1], known: true };
  if (p.url && !RESELLER.test(p.url)) return { url: p.url, known: true };
  return { url: `https://www.google.com/search?q=${encodeURIComponent(qName(p) + (p.city ? ' ' + p.city : '') + ' official tickets')}`, known: false };
}
/** O GetYourGuide busca melhor em inglês. */
const GYG_Q: [string, string][] = [
  ['anne frank', 'Anne Frank House'], ['van gogh', 'Van Gogh Museum'], ['heineken', 'Heineken Experience'],
  ['keukenhof', 'Keukenhof'], ['san marco', "St. Mark's Basilica"], ['barco pelos canais', 'Amsterdam canal cruise'], ['west end', 'West End show London'],
];
const CITY_EN: Record<string, string> = { 'Amsterdã': 'Amsterdam', 'Veneza': 'Venice', 'Londres': 'London', 'Bruxelas': 'Brussels', 'Milão': 'Milan', 'Edimburgo': 'Edinburgh', 'Lago di Como': 'Lake Como', 'Bruges': 'Bruges', 'Paris': 'Paris' };
function gygLink(p: Purchase) {
  const n = norm(p.name); const hit = GYG_Q.find(([k]) => n.includes(k));
  const city = p.city ? (CITY_EN[p.city] || p.city) : '';
  const q = hit ? (hit[1].toLowerCase().includes(city.toLowerCase()) ? hit[1] : `${hit[1]} ${city}`) : `${qName(p)} ${city}`;
  return `https://www.getyourguide.com/s/?q=${encodeURIComponent(q.trim())}`;
}

const lowest = (ps: PricePoint[], fx: ReturnType<typeof useFx>) =>
  ps.reduce<PricePoint | null>((m, p) => { const a = toBRL(fx, p.value, p.currency) ?? p.value, b = m ? (toBRL(fx, m.value, m.currency) ?? m.value) : Infinity; return a < b ? p : m; }, null);

function Spark({ ps }: { ps: PricePoint[] }) {
  if (ps.length < 2) return null;
  const v = ps.map(p => p.value), lo = Math.min(...v), hi = Math.max(...v), w = 90, h = 26;
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * w},${hi === lo ? h / 2 : h - 3 - ((x - lo) / (hi - lo)) * (h - 6)}`).join(' ');
  return <svg width={w} height={h} className="spark" aria-hidden="true"><polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

export default function Purchases({ t }: { t: Trip }) {
  const fx = useFx();
  const toast = useToast();
  const list = t.purchases || [];
  const [adding, setAdding] = useState<Purchase['kind'] | null>(null);

  const set = (id: string, fn: (p: Purchase) => void) => updateTrip(t.id, tr => { const p = tr.purchases?.find(x => x.id === id); if (p) fn(p); });

  const bought = list.filter(p => p.status === 'comprado');
  const open = list.filter(p => p.status === 'pesquisando');
  const spent = bought.reduce((a, p) => a + (p.paid ? toBRL(fx, p.paid.value, p.paid.currency) || 0 : 0), 0);
  const toSpend = open.reduce((a, p) => { const l = lowest(p.prices, fx); return a + (l ? (toBRL(fx, l.value, l.currency) || 0) : 0); }, 0);

  return (
    <div className="stack">
      <section className="card pad stack-sm">
        <div className="row wrap">
          <div><span className="eyebrow">Para não esquecer nada</span><h2>Compras e preços</h2></div>
        </div>
        <p className="muted small">Cada vez que vocês olharem o preço no GetYourGuide, no site oficial ou na Omio, registrem aqui. O app guarda o histórico, mostra o menor preço encontrado e converte para reais pelo câmbio do dia.</p>
        <div className="buy-sum">
          <div><small>A comprar</small><b>{open.length}</b><span className="muted small">{toSpend ? `≈ ${brl(toSpend)} pelos menores preços` : 'sem preços ainda'}</span></div>
          <Link to={`/viagem/${t.id}/reservas`} className="buy-sum-link"><small>Comprados (ficam em Reservas)</small><b>{bought.length}</b><span className="muted small">{spent ? `≈ ${brl(spent)} · ver em Reservas` : 'ver em Reservas'}</span></Link>
          {fx && <div><small className="row" style={{ gap: 4 }}>Câmbio <FxStamp fx={fx} /></small><b className="mono">€ {fx.brl.EUR.toFixed(2).replace('.', ',')}</b><span className="muted small">£ {fx.brl.GBP.toFixed(2).replace('.', ',')} · CHF {fx.brl.CHF.toFixed(2).replace('.', ',')}</span></div>}
        </div>
      </section>

      {GROUPS.map(g => {
        const items = list.filter(p => p.kind === g.kind && p.status !== 'comprado')
          .sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
        return (
          <section key={g.kind} className="stack-sm">
            <div className="row"><h3 className="row"><g.icon size={18} />{g.title}</h3><span className="muted small">{g.hint}</span><span className="sp" />
              <button className="btn btn-sm" onClick={() => setAdding(g.kind)}><Plus size={14} />Adicionar</button></div>
            {!items.length && <p className="muted small">Nada a comprar aqui. Os comprados estão em Reservas.</p>}
            <div className="buy-grid">{items.map(p => <BuyCard key={p.id} p={p} t={t} set={fn => set(p.id, fn)} fx={fx} toast={toast} />)}</div>
          </section>
        );
      })}
      {adding && <AddPurchase kind={adding} t={t} onClose={() => setAdding(null)} />}
    </div>
  );
}

export function BuyCard({ p, t, set, fx, toast }: { p: Purchase; t: Trip; set: (fn: (p: Purchase) => void) => void; fx: ReturnType<typeof useFx>; toast: (s: string) => void }) {
  const [price, setPrice] = useState(false);
  const [paid, setPaid] = useState(false);
  const low = lowest(p.prices, fx);
  const last = p.prices[p.prices.length - 1];
  const prev = p.prices[p.prices.length - 2];
  const diff = last && prev && last.currency === prev.currency ? last.value - prev.value : 0;
  const done = p.status === 'comprado';
  return (
    <article className="buy card">
      <GPhoto q={`${p.name}${p.city ? ', ' + p.city : ''}`} className="buy-img" width={700} />
      <div className="row wrap" style={{ alignItems: 'start' }}>
        <div className="stack-xs" style={{ flex: 1, minWidth: 0 }}>
          <b className="buy-name">{p.name}</b>
          <span className="muted small">{[p.city, p.date && fmtDM(p.date), p.people && `${p.people} pessoas`].filter(Boolean).join(' · ')}</span>
        </div>
        {done ? <span className="tag ok"><CheckCircle2 size={13} />Comprado</span> : <span className="tag warn">A comprar</span>}
      </div>
      {done && p.paid && <p className="buy-price"><b>{money(p.paid.value, p.paid.currency)}</b>{p.paid.currency !== 'BRL' && <span className="muted"> ≈ {brl(toBRL(fx, p.paid.value, p.paid.currency))}</span>}</p>}
      {!done && last && (
        <div className="buy-price row wrap">
          <span><small className="muted">Último</small><br /><b>{money(last.value, last.currency)}</b>{last.site && <span className="muted small"> · {last.site}</span>}</span>
          {diff !== 0 && <span className={cls('tag', diff < 0 ? 'ok' : 'bad')}>{diff < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}{diff < 0 ? 'caiu' : 'subiu'} {SYM[last.currency]} {Math.abs(diff).toFixed(2).replace('.', ',')}</span>}
          <span className="sp" />
          <Spark ps={p.prices} />
        </div>
      )}
      {!done && low && p.prices.length > 1 && <p className="small">Menor preço: <b>{money(low.value, low.currency)}</b>{low.site ? ` no ${low.site}` : ''} em {fmtDM(low.date)}{low.currency !== 'BRL' && <span className="muted"> (≈ {brl(toBRL(fx, low.value, low.currency))})</span>}</p>}
      {!done && last && p.prices.length === 1 && last.currency !== 'BRL' && <p className="muted small">≈ {brl(toBRL(fx, last.value, last.currency))} pelo câmbio de hoje</p>}
      {!done && !last && <p className="muted small">Nenhum preço registrado ainda.</p>}
      {!done && <SiteCompare p={p} fx={fx} />}
      <textarea className="buy-note" rows={1} defaultValue={p.note} placeholder="📝 Notas (horário, o que levar, dica…)" onBlur={e => { const v = e.target.value.trim(); if (v !== (p.note || '')) set(q => { q.note = v || undefined; }); }} />
      <Comments p={p} set={set} />
      {p.prices.length > 0 && <details className="small"><summary className="muted">Histórico ({p.prices.length})</summary>
        <ul className="price-log">{[...p.prices].reverse().map(x => <li key={x.id}><span className="mono">{fmtDM(x.date)}</span><b>{money(x.value, x.currency)}</b><span className="muted">{x.site}</span>
          <button className="icon-btn" aria-label="Apagar este preço" onClick={() => set(q => { q.prices = q.prices.filter(y => y.id !== x.id); })}><X size={13} /></button></li>)}</ul></details>}
      {p.kind === 'passeio' && (() => { const o = officialLink(p); return (
        <div className="buy-links">
          <a className="btn" href={o.url} target="_blank" rel="noopener">{o.known ? <ExternalLink size={15} /> : <Search size={15} />}{o.known ? 'Site oficial' : 'Buscar site oficial'}</a>
          <a className="btn btn-gyg" href={gygLink(p)} target="_blank" rel="noopener"><Search size={15} />GetYourGuide</a>
        </div>); })()}
      <div className="row wrap" style={{ gap: 6 }}>
        {p.kind !== 'passeio' && <a className="btn btn-sm" href={p.url || searchLink(p, p.site)} target="_blank" rel="noopener">{p.url ? <ExternalLink size={14} /> : <Search size={14} />}{p.site || 'Buscar'}</a>}
        {!done && <button className="btn btn-sm" onClick={() => setPrice(!price)}><Plus size={14} />Preço</button>}
        {!done && <button className="btn btn-sm" onClick={() => setPaid(!paid)}><CheckCircle2 size={14} />Comprei</button>}
        {done && <button className="btn btn-sm btn-ghost" onClick={() => set(q => { q.status = 'pesquisando'; })}>Voltar para a comprar</button>}
        <span className="sp" />
        <ConfirmDelete label="Excluir" onConfirm={() => updateTrip(t.id, tr => { tr.purchases = (tr.purchases || []).filter(x => x.id !== p.id); })} />
      </div>
      {price && <PriceForm sites={SITES[p.kind]} def={p.site} onSave={x => { set(q => { q.prices.push(x); }); setPrice(false); toast('Preço registrado'); }} />}
      {paid && <PriceForm sites={SITES[p.kind]} def={p.site} paid onSave={x => { set(q => { q.status = 'comprado'; q.paid = { value: x.value, currency: x.currency }; if (x.site) q.site = x.site; }); toFinance(t, p, x); setPaid(false); toast('Comprado e lançado no Financeiro'); }} />}
    </article>
  );
}

function PriceForm({ sites, def, paid, onSave }: { sites: string[]; def?: string; paid?: boolean; onSave: (p: PricePoint) => void }) {
  const [v, setV] = useState('');
  const [c, setC] = useState<Cur>('EUR');
  const [site, setSite] = useState(def || sites[0]);
  const n = parseFloat(v.replace(/\./g, '').replace(',', '.'));
  return (
    <form className="price-form" onSubmit={e => { e.preventDefault(); if (!(n > 0)) return; onSave({ id: uid(), date: today(), value: n, currency: c, site }); }}>
      <label className="f">{paid ? 'Quanto pagaram (total)' : 'Preço total'}<input inputMode="decimal" value={v} onChange={e => setV(e.target.value)} placeholder="ex.: 54,90" autoFocus /></label>
      <label className="f">Moeda<select value={c} onChange={e => setC(e.target.value as Cur)}>{CURS.map(x => <option key={x} value={x}>{SYM[x]} {x}</option>)}</select></label>
      <label className="f">Onde<select value={site} onChange={e => setSite(e.target.value)}>{sites.map(x => <option key={x}>{x}</option>)}</select></label>
      <button className="btn btn-primary btn-sm" disabled={!(n > 0)}>Salvar</button>
    </form>
  );
}

function AddPurchase({ kind, t, onClose }: { kind: Purchase['kind']; t: Trip; onClose: () => void }) {
  const [f, setF] = useState({ name: '', city: '', date: '', site: SITES[kind][0], url: '', people: '2', note: '' });
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const cities = [...new Set(t.days.map(d => d.city).filter(Boolean))];
  return (
    <div className="modal-wrap" onClick={onClose}>
      <form className="modal card" onClick={e => e.stopPropagation()} onSubmit={e => {
        e.preventDefault(); if (!f.name.trim()) return;
        updateTrip(t.id, tr => { tr.purchases = [...(tr.purchases || []), { id: uid(), kind, name: f.name.trim(), city: f.city || undefined, date: f.date || undefined, site: f.site, url: f.url.trim() || undefined, people: +f.people || undefined, status: 'pesquisando', prices: [], note: f.note || undefined }]; });
        onClose();
      }}>
        <div className="row"><h2>{kind === 'passeio' ? 'Novo passeio ou ingresso' : 'Novo trem, ônibus ou barco'}</h2><span className="sp" /><button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <label className="f">Nome<input value={f.name} onChange={up('name')} placeholder={kind === 'passeio' ? 'Ex.: Museu Van Gogh' : 'Ex.: Trem Milão → Veneza'} autoFocus maxLength={120} /></label>
        <div className="grid2">
          <label className="f">Cidade<input list="buy-cities" value={f.city} onChange={up('city')} maxLength={60} /></label>
          <label className="f">Data<input type="date" value={f.date} onChange={up('date')} min={t.start} max={t.end} /></label>
          <label className="f">Site<select value={f.site} onChange={up('site')}>{SITES[kind].map(x => <option key={x}>{x}</option>)}</select></label>
          <label className="f">Pessoas<input type="number" min={1} max={20} value={f.people} onChange={up('people')} /></label>
        </div>
        <datalist id="buy-cities">{cities.map(c => <option key={c} value={c} />)}</datalist>
        <label className="f">Link da página (opcional)<input type="url" value={f.url} onChange={up('url')} placeholder="Cole o link do GetYourGuide, da Omio ou do site oficial" /></label>
        <label className="f">Observação<input value={f.note} onChange={up('note')} maxLength={300} /></label>
        <button className="btn btn-primary" disabled={!f.name.trim()}>Adicionar</button>
      </form>
    </div>
  );
}


/** Ao marcar como comprado, lança (ou atualiza) o gasto no Financeiro da viagem. */
function toFinance(t: Trip, p: Purchase, x: PricePoint) {
  updateTrip(t.id, tr => {
    tr.finance = tr.finance || { expenses: [], fx: [] };
    const ex = tr.finance.expenses.find(e => e.purchaseId === p.id) || tr.finance.expenses.find(e => e.status === 'previsto' && norm(e.name) === norm(p.name));
    const data = { cat: p.kind === 'passeio' ? 'passeio' as const : 'transporte' as const, name: p.name, value: x.value, currency: x.currency, date: p.date, status: 'pago' as const, purchaseId: p.id, city: p.city };
    if (ex) Object.assign(ex, data, { brl: undefined, note: x.site ? 'Comprado no ' + x.site : ex.note });
    else tr.finance.expenses.push({ id: uid(), ...data, note: x.site ? 'Comprado no ' + x.site : undefined });
  });
}

/** Último preço visto em cada site, lado a lado, e atalhos para pesquisar nos outros. */
function SiteCompare({ p, fx }: { p: Purchase; fx: ReturnType<typeof useFx> }) {
  const bySite = new Map<string, PricePoint>();
  p.prices.forEach(x => bySite.set(x.site || 'Outro', x));
  const sites = [...bySite.entries()];
  const val = (x: PricePoint) => toBRL(fx, x.value, x.currency) ?? x.value;
  const best = sites.length > 1 ? sites.reduce((m, s) => val(s[1]) < val(m[1]) ? s : m)[0] : '';
  const others = SITES[p.kind].filter(s => s !== 'Outro' && !bySite.has(s));
  return (
    <div className="cmp">
      {sites.length > 1 && <div className="cmp-row">{sites.map(([site, x]) => (
        <span key={site} className={cls('cmp-chip', site === best && 'best')}><small>{site}</small><b>{money(x.value, x.currency)}</b>{site === best && <em>mais barato</em>}</span>
      ))}</div>}
      {others.length > 0 && <small className="muted">Comparar em: {others.map((s, i) => <span key={s}>{i ? ' · ' : ''}<a href={s === 'Site oficial' ? officialLink(p).url : s === 'GetYourGuide' ? gygLink(p) : searchLink(p, s)} target="_blank" rel="noopener">{s}</a></span>)}</small>}
    </div>
  );
}

const EMOJIS = ['😍', '🤩', '👍', '❤️', '😂', '😬', '💸', '⏰', '📸', '🍷', '✅', '🙏'];

/** Comentários do casal no passeio, com emojis rápidos. */
function Comments({ p, set }: { p: Purchase; set: (fn: (p: Purchase) => void) => void }) {
  const [me] = useMe();
  const [txt, setTxt] = useState('');
  const [open, setOpen] = useState(false);
  const list = p.comments || [];
  const send = (text: string) => { const v = text.trim(); if (!v) return; set(q => { q.comments = [...(q.comments || []), { id: uid(), who: me, text: v, ts: Date.now() }]; }); setTxt(''); };
  return (
    <div className="buy-cmts">
      {list.map(c => (
        <div key={c.id} className={cls('cmt', c.who === me && 'mine')}>
          <span className="cmt-who">{c.who}</span><span className="cmt-txt">{c.text}</span>
          <small className="muted">{new Date(c.ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small>
          {c.who === me && <button className="icon-btn sm" aria-label="Apagar comentário" onClick={() => set(q => { q.comments = (q.comments || []).filter(x => x.id !== c.id); })}><X size={12} /></button>}
        </div>
      ))}
      {!open && <button className="btn btn-sm btn-ghost" style={{ alignSelf: 'start' }} onClick={() => setOpen(true)}><MessageCircle size={14} />{list.length ? 'Responder' : 'Comentar'}</button>}
      {open && <>
        <div className="emoji-row">{EMOJIS.map(e => <button key={e} type="button" onClick={() => setTxt(x => x + e)} aria-label={'Emoji ' + e}>{e}</button>)}</div>
        <form className="row" onSubmit={ev => { ev.preventDefault(); send(txt); }}>
          <input value={txt} onChange={e => setTxt(e.target.value)} placeholder="Escreva um comentário…" maxLength={400} autoFocus style={{ flex: 1, minWidth: 0 }} />
          <button className="btn btn-primary btn-sm" disabled={!txt.trim()} aria-label="Enviar"><Send size={14} /></button>
        </form>
      </>}
    </div>
  );
}
