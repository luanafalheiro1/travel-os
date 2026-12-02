import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Undo2 } from 'lucide-react';
import { updateTrip, useDB } from '../lib/store';
import { CURS, SYM, type Cur } from '../lib/fx';
import { cls, today, uid } from '../lib/util';
import type { ExpenseCat, Trip } from '../types';
import { CATS } from './trip/Finance';
import { getMe } from '../lib/me';

/* Recebe gastos do Atalho do iPhone (automação "Transação" da Carteira) ou do botão "Gastei".
   Endereço: #/gastei?v=12,50 €&loja=Pret A Manger&cartao=Wise&auto=1 */

const GUESS: [ExpenseCat, RegExp][] = [
  ['comida', /brouw|brew|beer|bier|cervej|restaur|ristor|trattor|pizz|caf[eé]|coffee|starbucks|pret|mcdonald|burger|kfc|bar\b|pub\b|bakery|bakker|boulang|gelat|food|eat|sushi|kebab|deli|albert heijn|jumbo|tesco|sainsbury|waitrose|carrefour|spar\b|coop|esselunga|lidl|aldi|delhaize|m&s food|co-op/i],
  ['transporte', /tfl|transport for london|metro|underground|uber|bolt|taxi|ns\b|ns reizen|gvb|sncb|stib|trenitalia|trenord|italo|rhb|sbb|national rail|lner|avanti|trainline|omio|bus|flixbus|atm milano|actv|vaporetto|navigazione/i],
  ['passeio', /museum|museo|mus[eé]e|ticket|tour|getyourguide|tiqets|experience|keukenhof|palace|castle/i],
  ['compras', /zara|primark|h&m|uniqlo|boots|apple|store|shop|market|duty free|souvenir/i],
];
export function guessCat(m: string): ExpenseCat { return GUESS.find(([, r]) => r.test(m))?.[0] || 'outros'; }

/** Lê "€12,50", "12.50 EUR", "£ 3,40", "R$ 50" e devolve valor e moeda. */
export function parseAmount(raw: string): { value: number; currency: Cur } | null {
  if (!raw) return null;
  const s = raw.trim();
  const currency: Cur = /£|GBP/i.test(s) ? 'GBP' : /R\$|BRL/i.test(s) ? 'BRL' : /CHF|Fr\./i.test(s) ? 'CHF' : /US\$|USD|\$/i.test(s) ? 'USD' : 'EUR';
  let n = s.replace(/[^\d.,-]/g, '');
  if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, '').replace(',', '.'); else n = n.replace(/,/g, '');
  const value = Math.abs(parseFloat(n));
  return value > 0 ? { value, currency } : null;
}

const activeTrip = (trips: Trip[]) => trips.find(t => t.start <= today() && today() <= t.end);

export default function Spend() {
  const db = useDB();
  const [sp] = useSearchParams();
  const amt = parseAmount(sp.get('v') || '');
  const loja = (sp.get('loja') || '').slice(0, 120);
  const cartao = (sp.get('cartao') || '').slice(0, 40);
  const live = activeTrip(db.trips);
  const [tripId, setTripId] = useState(sp.get('trip') || live?.id || '');
  const [date, setDate] = useState(today());
  const [f, setF] = useState({ value: amt ? String(amt.value).replace('.', ',') : '', currency: (amt?.currency || 'EUR') as Cur, name: loja, cat: guessCat(loja), via: cartao });
  const [saved, setSaved] = useState<{ trip: string; id: string } | null>(null);
  const once = useRef(false);

  const save = () => {
    const t = db.trips.find(x => x.id === tripId); const v = parseFloat(f.value.replace(/\./g, '').replace(',', '.'));
    if (!t || !(v > 0)) return;
    const id = uid(); const city = t.days.find(d => d.date === date)?.city;
    updateTrip(t.id, tr => {
      tr.finance = tr.finance || { expenses: [], fx: [] };
      tr.finance.expenses.push({ id, cat: f.cat, name: f.name.trim() || CATS.find(c => c.id === f.cat)!.label, value: v, currency: f.currency, date, status: 'pago', city, via: f.via || undefined, onTrip: true, paidBy: getMe(), split: 'half' });
    });
    setSaved({ trip: t.id, id });
  };
  // automático só durante uma viagem: fora dela, mostra o formulário para escolher
  useEffect(() => { if (!once.current && sp.get('auto') === '1' && live && amt) { once.current = true; save(); } }, []);

  if (saved) {
    const t = db.trips.find(x => x.id === saved.trip);
    return (
      <div className="spend-done card pad">
        <CheckCircle2 size={44} />
        <h1>Lançado</h1>
        <p><b>{SYM[f.currency]} {f.value}</b> · {f.name || 'Gasto'} · {CATS.find(c => c.id === f.cat)?.label}</p>
        <p className="muted small">Em {t?.name}{f.via ? ', pago com ' + f.via : ''}. Já pode fechar esta tela.</p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => { updateTrip(saved.trip, tr => { if (tr.finance) tr.finance.expenses = tr.finance.expenses.filter(x => x.id !== saved.id); }); setSaved(null); }}><Undo2 size={15} />Desfazer</button>
          <Link className="btn btn-primary" to={`/viagem/${saved.trip}/financeiro`}>Ver financeiro</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-lg spend">
      <div><span className="eyebrow">Lançamento rápido</span><h1>Gastei</h1>
        {!live && sp.get('auto') === '1' && <p className="note-box small">Nenhuma viagem acontecendo hoje, então nada é lançado sozinho. Escolham a viagem abaixo se quiserem lançar mesmo assim.</p>}</div>
      <form className="card pad stack" onSubmit={e => { e.preventDefault(); save(); }}>
        <label className="f">Viagem<select value={tripId} onChange={e => setTripId(e.target.value)}><option value="">Escolha…</option>{db.trips.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <div className="spend-amt">
          <select value={f.currency} onChange={e => setF({ ...f, currency: e.target.value as Cur })} aria-label="Moeda">{CURS.map(c => <option key={c} value={c}>{SYM[c]}</option>)}</select>
          <input inputMode="decimal" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} placeholder="0,00" aria-label="Valor" autoFocus={!amt} />
        </div>
        <div className="cat-pick">{CATS.filter(c => c.id !== 'passagem' && c.id !== 'hospedagem').map(c => <button type="button" key={c.id} className={cls('chip-btn', f.cat === c.id && 'on')} onClick={() => setF({ ...f, cat: c.id })}>{c.emoji} {c.label.split(' (')[0]}</button>)}</div>
        <label className="f">Onde<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ex.: Pret A Manger" maxLength={120} /></label>
        <label className="f">Dia<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <div className="seg">{['Wise', 'Revolut', 'Dinheiro'].map(v => <button type="button" key={v} className={f.via === v ? 'on' : ''} onClick={() => setF({ ...f, via: v })}>{v}</button>)}</div>
        <button className="btn btn-primary" disabled={!tripId || !f.value}>Lançar gasto</button>
      </form>
    </div>
  );
}
