import { useRef, useState } from 'react';
import { ClipboardPaste, FileUp, Loader2, X } from 'lucide-react';
import { saveDocBlob, update, updateTrip } from '../../lib/store';
import { parseBooking, pdfText, type ParsedBooking, type ParsedLeg } from '../../lib/parseBooking';
import { cityInfo } from '../../data/cities';
import { fmtShort, norm, uid } from '../../lib/util';
import type { Doc, Leg, Stay, Trip } from '../../types';
import { money } from '../../lib/fx';

/** Acha a cidade da viagem citada num texto ("London Heathrow Airport" → "Londres"). */
export function tripCity(t: Trip, s?: string): string | undefined {
  if (!s) return undefined;
  const n = ' ' + norm(s) + ' ';
  return t.cities.find(c => {
    const alts = [c, cityInfo(c)?.q?.split(',')[0] || ''].map(x => norm(x)).filter(x => x.length > 2);
    const extra: Record<string, string[]> = { londres: ['london', 'heathrow', 'gatwick', 'stansted', 'luton'], amsterda: ['amsterdam', 'schiphol'], bruxelas: ['brussels', 'bruxelles', 'brussel', 'zaventem'], milao: ['milan', 'milano', 'linate', 'malpensa'], roma: ['rome', 'fiumicino'], veneza: ['venice', 'venezia'], paris: ['orly', 'cdg'] };
    const k = norm(c).replace(/\s/g, '');
    return [...alts, ...(extra[k] || [])].some(a => n.includes(' ' + a + ' ') || n.includes(' ' + a));
  });
}

/** Colar o e-mail ou escolher o PDF da reserva: o app lê e preenche. */
export default function ImportBooking({ t, onStay, onLeg, onClose }: { t: Trip; onStay: (s: Stay) => void; onLeg: (l: Leg) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [keepPdf, setKeepPdf] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState<ParsedBooking | null>(null);
  const [pick, setPick] = useState<boolean[]>([]);
  const ref = useRef<HTMLInputElement>(null);

  const read = async (f?: File | null) => {
    setErr(''); setRes(null); setBusy(true);
    try {
      let raw = text;
      if (f) raw = await pdfText(f);
      if (!raw.trim()) { setErr(f ? 'Esse PDF é uma imagem (sem texto). Abra o e-mail da reserva e cole o texto aqui.' : 'Cole o texto do e-mail da reserva.'); setBusy(false); return; }
      const r = parseBooking(raw, t.start);
      if (r.kind === 'unknown') setErr('Não consegui identificar a reserva. Confira se o texto tem as datas, ou cadastre à mão.');
      setRes(r); setPick(r.legs.map(() => true));
    } catch { setErr('Não consegui ler esse arquivo.'); }
    setBusy(false);
  };

  /** guarda o PDF em Documentos e devolve o id para ligar na reserva */
  const savePdf = async (kind: string, title: string) => {
    if (!file || !keepPdf) return undefined;
    const id = uid(); await saveDocBlob(id, file);
    const d: Doc = { id, trip: t.id, title, kind, name: file.name, type: file.type || 'application/pdf', size: file.size, ts: Date.now() };
    update(db => { db.docs = [...(db.docs || []), d]; });
    return id;
  };

  const useStay = async () => {
    const r = res!; const city = tripCity(t, (r.address || '') + ' ' + (r.name || '')) || '';
    const same = t.stays.find(s => s.checkin === r.checkin || (r.name && norm(s.name) === norm(r.name)));
    const base: Stay = same || { id: uid(), city, name: '', checkin: r.checkin!, checkout: r.checkout!, info: [] };
    const info = [...base.info.filter(([k]) => !/^(check-in|check-out|valor|pin|reservado por)$/i.test(k))];
    if (r.timeIn) info.push(['Check-in', 'a partir das ' + r.timeIn]);
    if (r.timeOut) info.push(['Check-out', 'até ' + r.timeOut]);
    if (r.price) info.push(['Valor', money(r.price.value, r.price.currency)]);
    if (r.pin) info.push(['PIN', r.pin]);
    if (r.provider) info.push(['Reservado por', r.provider]);
    const docId = await savePdf('Hospedagem', r.name || 'Reserva de hospedagem');
    onStay({ ...base, city: base.city || city, name: r.name || base.name, checkin: r.checkin!, checkout: r.checkout!, q: r.address ? `${r.name || ''}, ${r.address}`.replace(/^, /, '') : base.q, info, conf: r.conf || base.conf, booked: true, docId: docId || base.docId });
  };

  const toLeg = (p: ParsedLeg, docId?: string): Leg => {
    const same = t.legs.find(l => l.date === p.date && ((p.number && l.number === p.number) || (!p.number && l.mode === p.mode && (!p.dep || l.dep === p.dep))));
    const r = res!;
    return {
      ...(same || { id: uid(), from: '', to: '' }),
      date: p.date || same?.date || t.start, mode: p.mode, from: tripCity(t, p.from) || p.from || same?.from || '', to: tripCity(t, p.to) || p.to || same?.to || '',
      fromCode: p.fromCode || same?.fromCode, toCode: p.toCode || same?.toCode, dep: p.dep || same?.dep, arr: p.arr || same?.arr, arrDate: p.arrDate || same?.arrDate,
      number: p.number || same?.number, conf: r.conf || same?.conf, booked: true, docId: docId || same?.docId,
      price: r.legs.length === 1 && r.price ? r.price : same?.price,
      note: same?.note || (r.provider ? 'Comprado pela ' + r.provider : undefined),
    } as Leg;
  };
  const useLegs = async () => {
    const r = res!; const chosen = r.legs.filter((_, i) => pick[i]);
    const docId = await savePdf(chosen[0]?.mode === 'Trem' ? 'Trens e transportes' : 'Passagens', `${chosen[0]?.mode || 'Trajeto'} ${chosen[0]?.from || ''} → ${chosen[chosen.length - 1]?.to || ''}`.trim());
    if (chosen.length === 1) { onLeg(toLeg(chosen[0], docId)); return; }
    updateTrip(t.id, tr => {
      chosen.forEach(p => { const l = toLeg(p, docId); const k = tr.legs.findIndex(x => x.id === l.id); if (k >= 0) tr.legs[k] = l; else tr.legs.push(l); });
      tr.legs.sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || '')));
    });
    onClose();
  };

  const exists = res?.kind === 'stay' && t.stays.find(s => s.checkin === res.checkin || (res.name && norm(s.name) === norm(res.name)));
  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal card" onClick={e => e.stopPropagation()}>
        <div className="row"><h2><ClipboardPaste size={20} /> Importar reserva</h2><span className="sp" /><button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <p className="muted small" style={{ margin: 0 }}>Escolha o PDF da reserva ou cole o texto do e-mail de confirmação (Booking, Airbnb, Omio, companhia aérea). O app preenche hotel, datas, horários, número da reserva e preço. Você confere antes de salvar.</p>
        <input ref={ref} type="file" accept="application/pdf" hidden onChange={e => { const f = e.target.files?.[0] || null; setFile(f); if (f) read(f); }} />
        <button className="btn" onClick={() => ref.current?.click()} disabled={busy}><FileUp size={16} />{file ? file.name : 'Escolher o PDF'}</button>
        <label className="f">Ou cole o texto do e-mail<textarea rows={6} value={text} onChange={e => { setText(e.target.value); setFile(null); }} placeholder="Copie tudo do e-mail de confirmação e cole aqui" /></label>
        {!file && <button className="btn btn-primary" disabled={busy || !text.trim()} onClick={() => read(null)}>{busy ? <Loader2 className="spin" size={16} /> : null}Ler reserva</button>}
        {busy && file && <p className="small row"><Loader2 className="spin" size={14} />Lendo o PDF…</p>}
        {err && <p className="err small" style={{ margin: 0 }}>{err}</p>}

        {res?.kind === 'stay' && (
          <div className="import-res stack-sm">
            <b>🏨 {res.name || 'Hospedagem'}</b>
            <small className="muted">{fmtShort(res.checkin!)} a {fmtShort(res.checkout!)}{res.timeIn ? ` · entrada ${res.timeIn}` : ''}{res.timeOut ? ` · saída até ${res.timeOut}` : ''}</small>
            {res.address && <small className="muted">{res.address}</small>}
            <small>{[res.conf && 'Confirmação encontrada', res.pin && 'PIN encontrado', res.price && money(res.price.value, res.price.currency), res.provider].filter(Boolean).join(' · ')}</small>
            {exists && <p className="note-box small" style={{ margin: 0 }}>Vai atualizar a hospedagem que já existe: <b>{exists.name}</b>. Nada é apagado.</p>}
          </div>
        )}
        {res?.kind === 'legs' && (
          <div className="import-res stack-sm">
            {res.legs.map((l, i) => (
              <label key={i} className="row small" style={{ alignItems: 'start' }}>
                {res.legs.length > 1 && <input type="checkbox" checked={pick[i]} onChange={e => setPick(p => p.map((x, k) => k === i ? e.target.checked : x))} />}
                <span><b>{l.mode === 'Trem' ? '🚆' : '✈️'} {tripCity(t, l.from) || l.from} → {tripCity(t, l.to) || l.to}</b>{l.number ? ` · ${l.number}` : ''}<br />
                  <span className="muted">{l.date ? fmtShort(l.date) : 'sem data'}{l.dep ? ` · ${l.dep}` : ''}{l.arr ? ` → ${l.arr}` : ''}{l.arrDate ? ` (${fmtShort(l.arrDate)})` : ''}</span></span>
              </label>
            ))}
            <small>{[res.conf && 'Confirmação encontrada', res.legs.length === 1 && res.price && money(res.price.value, res.price.currency), res.provider].filter(Boolean).join(' · ')}</small>
          </div>
        )}
        {res && res.kind !== 'unknown' && file && <label className="row small"><input type="checkbox" checked={keepPdf} onChange={e => setKeepPdf(e.target.checked)} />Guardar o PDF em Documentos e ligar à reserva</label>}
        {res?.kind === 'stay' && <button className="btn btn-primary" onClick={useStay}>Conferir e salvar</button>}
        {res?.kind === 'legs' && <button className="btn btn-primary" disabled={!pick.some(Boolean)} onClick={useLegs}>{res.legs.length > 1 ? `Salvar ${pick.filter(Boolean).length} trechos` : 'Conferir e salvar'}</button>}
      </div>
    </div>
  );
}
