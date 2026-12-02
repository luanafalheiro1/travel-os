import { useState } from 'react';
import { ArrowLeftRight, BellRing, ExternalLink, Plane, Plus, Save, TrendingDown, TrendingUp, Trash2, X } from 'lucide-react';
import { update, useDB } from '../lib/store';
import { CURS, SYM, money, type Cur } from '../lib/fx';
import { cls, fmtDM, today, uid } from '../lib/util';
import type { FlightSearch, PricePoint } from '../types';
import { Empty } from '../components/bits';
import { useToast } from '../App';

/* Códigos de aeroporto/cidade mais usados. O Skyscanner e o Kayak precisam do código; o Google Flights aceita também o nome. */
const AIRPORTS: [string, string][] = [
  ['RIO', 'Rio de Janeiro (todos)'], ['GIG', 'Rio, Galeão'], ['SDU', 'Rio, Santos Dumont'], ['SAO', 'São Paulo (todos)'], ['GRU', 'São Paulo, Guarulhos'],
  ['LIS', 'Lisboa'], ['OPO', 'Porto'], ['MAD', 'Madri'], ['BCN', 'Barcelona'], ['LON', 'Londres (todos)'], ['LHR', 'Londres, Heathrow'], ['PAR', 'Paris (todos)'],
  ['CDG', 'Paris, Charles de Gaulle'], ['ROM', 'Roma (todos)'], ['FCO', 'Roma, Fiumicino'], ['MIL', 'Milão (todos)'], ['AMS', 'Amsterdã'], ['FRA', 'Frankfurt'],
  ['ZRH', 'Zurique'], ['ATH', 'Atenas'], ['IST', 'Istambul'], ['DXB', 'Dubai'], ['NYC', 'Nova York (todos)'], ['MIA', 'Miami'], ['ORL', 'Orlando (todos)'],
  ['MCO', 'Orlando'], ['BUE', 'Buenos Aires (todos)'], ['SCL', 'Santiago'], ['LIM', 'Lima'], ['CUN', 'Cancún'], ['MEX', 'Cidade do México'], ['TYO', 'Tóquio (todos)'],
  ['SSA', 'Salvador'], ['REC', 'Recife'], ['FOR', 'Fortaleza'], ['FLN', 'Florianópolis'], ['NAT', 'Natal'], ['MCZ', 'Maceió'], ['IGU', 'Foz do Iguaçu'],
];
const SITES = ['Google Flights', 'Skyscanner', 'Kayak', 'Melhores Destinos', 'Site da companhia', 'Outro'];
const name = (c: string) => AIRPORTS.find(a => a[0] === c.toUpperCase())?.[1] || c.toUpperCase();
const yymmdd = (d: string) => d.slice(2).replace(/-/g, '');

export function links(s: Pick<FlightSearch, 'from' | 'to' | 'out' | 'back' | 'adults'>) {
  const f = s.from.toUpperCase(), t = s.to.toUpperCase(), a = s.adults || 1;
  const q = `Flights from ${f} to ${t}` + (s.out ? ` on ${s.out}` : '') + (s.back ? ` through ${s.back}` : s.out ? ' one way' : '') + (a > 1 ? ` for ${a} adults` : '');
  return [
    { site: 'Google Flights', url: `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&hl=pt-BR&curr=BRL`, hint: 'Melhor para ver o calendário de preços e ativar alerta' },
    { site: 'Skyscanner', url: s.out ? `https://www.skyscanner.com.br/transporte/passagens-aereas/${f.toLowerCase()}/${t.toLowerCase()}/${yymmdd(s.out)}/${s.back ? yymmdd(s.back) + '/' : ''}?adultsv2=${a}` : `https://www.skyscanner.com.br/transporte/passagens-aereas/${f.toLowerCase()}/${t.toLowerCase()}/`, hint: 'Sem data: mostra o mês mais barato' },
    { site: 'Kayak', url: `https://www.kayak.com.br/flights/${f}-${t}/${s.out || ''}${s.back ? '/' + s.back : ''}/${a}adults?sort=price_a`, hint: 'Compara agências e companhias' },
    { site: 'Melhores Destinos', url: `https://www.melhoresdestinos.com.br/?s=${encodeURIComponent(name(t).split(' (')[0].split(',')[0])}`, hint: 'Promoções e passagens com milhas para esse destino' },
  ];
}

export default function Flights() {
  const db = useDB();
  const toast = useToast();
  const [f, setF] = useState({ from: 'RIO', to: '', out: '', back: '', adults: 2, oneWay: false });
  const saved = [...(db.flights || [])].sort((a, b) => b.ts - a.ts);
  const ready = f.from.length === 3 && f.to.length === 3;
  const cur = { from: f.from, to: f.to, out: f.out || undefined, back: f.oneWay ? undefined : f.back || undefined, adults: f.adults };
  const swap = () => setF({ ...f, from: f.to, to: f.from });

  return (
    <div className="stack-lg">
      <div><span className="eyebrow">Próximas viagens</span><h1>Passagens</h1><p className="muted">Escolham origem, destino e datas: o app monta a busca pronta em cada site. Salvem a busca para anotar os preços e acompanhar se subiu ou caiu.</p></div>

      <section className="card pad stack fl-form">
        <datalist id="iata">{AIRPORTS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</datalist>
        <div className="fl-route">
          <label className="f">De<input list="iata" value={f.from} maxLength={3} onChange={e => setF({ ...f, from: e.target.value.toUpperCase() })} placeholder="RIO" /><small>{name(f.from)}</small></label>
          <button className="icon-btn" onClick={swap} aria-label="Inverter origem e destino"><ArrowLeftRight size={18} /></button>
          <label className="f">Para<input list="iata" value={f.to} maxLength={3} onChange={e => setF({ ...f, to: e.target.value.toUpperCase() })} placeholder="LIS" /><small>{f.to ? name(f.to) : 'código do aeroporto ou da cidade'}</small></label>
        </div>
        <div className="fl-dates">
          <label className="f">Ida<input type="date" value={f.out} min={today()} onChange={e => setF({ ...f, out: e.target.value })} /></label>
          {!f.oneWay && <label className="f">Volta<input type="date" value={f.back} min={f.out || today()} onChange={e => setF({ ...f, back: e.target.value })} /></label>}
          <label className="f">Pessoas<input type="number" min={1} max={9} value={f.adults} onChange={e => setF({ ...f, adults: Math.max(1, +e.target.value || 1) })} /></label>
          <label className="check"><input type="checkbox" checked={f.oneWay} onChange={e => setF({ ...f, oneWay: e.target.checked })} />Só ida</label>
        </div>
        <small className="muted">Sem datas, a busca mostra os preços do mês ou do ano, bom para descobrir a época mais barata.</small>
        <div className="fl-links">
          {links(cur).map(l => <a key={l.site} className={cls('fl-link', !ready && 'off')} href={ready ? l.url : undefined} target="_blank" rel="noopener" aria-disabled={!ready}>
            <b>{l.site}<ExternalLink size={14} /></b><small>{l.hint}</small></a>)}
        </div>
        <div className="row wrap">
          <button className="btn btn-primary" disabled={!ready} onClick={() => { update(d => { d.flights = [...(d.flights || []), { id: uid(), ...cur, prices: [], ts: Date.now() }]; }); toast('Busca salva'); }}><Save size={16} />Salvar esta busca</button>
          <a className="btn" href="https://www.melhoresdestinos.com.br/" target="_blank" rel="noopener">Promoções do dia no Melhores Destinos<ExternalLink size={14} /></a>
        </div>
        <p className="note-sync small row"><BellRing size={15} />Para receber aviso quando o preço cair, abram a busca no Google Flights e liguem "Acompanhar preços": o Google manda e-mail.</p>
      </section>

      <section className="stack">
        <h2>Buscas salvas</h2>
        {!saved.length && <Empty title="Nenhuma busca salva">Salvem uma rota para ir anotando os preços que encontrarem.</Empty>}
        <div className="buy-grid">{saved.map(s => <Saved key={s.id} s={s} />)}</div>
      </section>
    </div>
  );
}

function Saved({ s }: { s: FlightSearch }) {
  const [add, setAdd] = useState(false);
  const set = (fn: (x: FlightSearch) => void) => update(d => { const x = d.flights?.find(y => y.id === s.id); if (x) fn(x); });
  const last = s.prices[s.prices.length - 1], prev = s.prices[s.prices.length - 2];
  const low = s.prices.reduce<PricePoint | null>((m, p) => !m || (p.currency === m.currency && p.value < m.value) ? p : m, null);
  const diff = last && prev && last.currency === prev.currency ? last.value - prev.value : 0;
  return (
    <article className="card buy">
      <div className="row" style={{ alignItems: 'start' }}>
        <div className="stack-xs" style={{ flex: 1 }}>
          <b className="fl-title"><Plane size={16} />{s.from} → {s.to}</b>
          <span className="muted small">{name(s.from)} → {name(s.to)}</span>
          <span className="muted small">{s.out ? `${fmtDM(s.out)}${s.back ? ' a ' + fmtDM(s.back) : ' (só ida)'}` : 'Datas flexíveis'} · {s.adults} {s.adults === 1 ? 'pessoa' : 'pessoas'}</span>
        </div>
        <button className="icon-btn sm" aria-label="Apagar busca" onClick={() => update(d => { d.flights = (d.flights || []).filter(x => x.id !== s.id); })}><Trash2 size={14} /></button>
      </div>
      {last ? (
        <div className="row wrap">
          <span><small className="muted">Último preço</small><br /><b className="buy-price">{money(last.value, last.currency)}</b> <span className="muted small">{last.site} · {fmtDM(last.date)}</span></span>
          {diff !== 0 && <span className={cls('tag', diff < 0 ? 'ok' : 'bad')}>{diff < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}{diff < 0 ? 'caiu' : 'subiu'} {SYM[last.currency]} {Math.abs(diff).toLocaleString('pt-BR')}</span>}
        </div>
      ) : <p className="muted small">Nenhum preço anotado ainda.</p>}
      {low && s.prices.length > 1 && <p className="small">Menor: <b>{money(low.value, low.currency)}</b> no {low.site} em {fmtDM(low.date)}</p>}
      <div className="chips-row">{links(s).map(l => <a key={l.site} className="chip-btn sm" href={l.url} target="_blank" rel="noopener">{l.site}</a>)}</div>
      {s.prices.length > 0 && <details className="small"><summary className="muted">Histórico ({s.prices.length})</summary>
        <ul className="price-log">{[...s.prices].reverse().map(x => <li key={x.id}><span className="mono">{fmtDM(x.date)}</span><b>{money(x.value, x.currency)}</b><span className="muted">{x.site}</span>
          <button className="icon-btn" aria-label="Apagar este preço" onClick={() => set(q => { q.prices = q.prices.filter(y => y.id !== x.id); })}><X size={13} /></button></li>)}</ul></details>}
      {!add ? <button className="btn btn-sm" style={{ alignSelf: 'start' }} onClick={() => setAdd(true)}><Plus size={14} />Anotar preço</button>
        : <PriceAdd onSave={p => { set(q => { q.prices.push(p); }); setAdd(false); }} />}
    </article>
  );
}

function PriceAdd({ onSave }: { onSave: (p: PricePoint) => void }) {
  const [v, setV] = useState(''); const [c, setC] = useState<Cur>('BRL'); const [site, setSite] = useState(SITES[0]);
  const n = parseFloat(v.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return (
    <form className="price-form" onSubmit={e => { e.preventDefault(); if (n > 0) onSave({ id: uid(), date: today(), value: n, currency: c, site }); }}>
      <label className="f">Preço total<input inputMode="decimal" value={v} onChange={e => setV(e.target.value)} placeholder="4.890" autoFocus /></label>
      <label className="f">Moeda<select value={c} onChange={e => setC(e.target.value as Cur)}>{CURS.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
      <label className="f">Onde<select value={site} onChange={e => setSite(e.target.value)}>{SITES.map(x => <option key={x}>{x}</option>)}</select></label>
      <button className="btn btn-primary btn-sm" disabled={!(n > 0)}>Salvar</button>
    </form>
  );
}
