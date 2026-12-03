import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Search, Trash2, Upload, X } from 'lucide-react';
import { photoURL, savePhotoBlob, shrinkImage, update, useDB } from '../lib/store';
import { cachedCover, cachedPhoto, photoFor, photosFor, useMaps } from '../lib/gmaps';
import { useWeather, wxLabel } from '../lib/weather';
import { cityInfo } from '../data/cities';
import { cls, timeIn, uid } from '../lib/util';
import type { Cover, Trip } from '../types';
import { useNow } from './bits';

/* ---------- capa: foto do aparelho ou do Google ---------- */
function grad(s: string) {
  let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg, hsl(${h} 45% 62%), hsl(${(h + 40) % 360} 40% 38%))`;
}

export function useCoverSrc(cover: Cover | undefined, q: string | undefined, width = 1400) {
  const { status } = useMaps();
  const [src, setSrc] = useState<string | null>(() => cover?.kind === 'google' ? cachedCover(cover.q, cover.idx, width) : (!cover && q ? cachedPhoto(q) : null));
  useEffect(() => {
    let live = true;
    const set = (u: string | null) => live && setSrc(u);
    if (cover?.kind === 'local') photoURL(cover.id).then(set);
    else if (cover?.kind === 'google') { const c = cachedCover(cover.q, cover.idx, width); if (c) set(c); else if (status === 'ready') photosFor(cover.q, 10, width).then(a => set(a[cover.idx] || a[0] || null)); }
    else if (q) { const c = cachedPhoto(q); if (c) set(c); else if (status === 'ready') photoFor(q, width).then(set); }
    else set(null);
    return () => { live = false; };
  }, [cover?.kind, (cover as any)?.id, (cover as any)?.q, (cover as any)?.idx, q, status, width]);
  return src;
}

export function CoverImg({ cover, q, className, children, width }: { cover?: Cover; q?: string; className?: string; children?: React.ReactNode; width?: number }) {
  const src = useCoverSrc(cover, q, width);
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return (
    <div className={cls('gphoto', className)} style={{ background: grad(q || 'x') }}>
      {src && !bad && <img src={src} alt="" loading="lazy" onError={() => setBad(true)} />}
      {children}
    </div>
  );
}

export function CoverPicker({ trip, title, q, current, onPick, onClose }: { trip: Trip; title: string; q: string; current?: Cover; onPick: (c: Cover | null) => void; onClose: () => void }) {
  const db = useDB();
  const { status } = useMaps();
  const [tab, setTab] = useState<'mine' | 'google'>(current?.kind === 'local' ? 'mine' : 'google');
  const [query, setQuery] = useState(current?.kind === 'google' ? current.q : q);
  const [shots, setShots] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const mine = db.photos.filter(p => p.trip === trip.id);
  const [mineUrls, setMineUrls] = useState<Record<string, string>>({});
  useEffect(() => { mine.forEach(p => { if (!mineUrls[p.id]) photoURL(p.id).then(u => u && setMineUrls(m => ({ ...m, [p.id]: u }))); }); }, [mine.length]);
  const search = (s: string) => { if (status !== 'ready') return; setBusy(true); setShots(null); photosFor(s, 10, 800).then(a => setShots(a)).finally(() => setBusy(false)); };
  useEffect(() => { if (tab === 'google') search(query); }, [tab, status]);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const f = files[0];
    const id = uid();
    await savePhotoBlob(id, await shrinkImage(f));
    update(d => d.photos.push({ id, trip: trip.id, day: trip.start, caption: 'Capa', ts: Date.now() }));
    onPick({ kind: 'local', id }); onClose();
  };
  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal card wide" onClick={e => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="row"><h2>{title}</h2><span className="sp" /><button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>Minhas fotos</button>
          <button role="tab" aria-selected={tab === 'google'} className={tab === 'google' ? 'on' : ''} onClick={() => setTab('google')}>Fotos do lugar (Google)</button>
        </div>
        {tab === 'mine' && (
          <div className="stack-sm">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => upload(e.target.files)} />
            <button className="btn" onClick={() => fileRef.current?.click()}><Upload size={16} />Enviar uma foto do aparelho</button>
            {mine.length ? <div className="pick-grid">{mine.map(p => (
              <button key={p.id} className={cls('pick', current?.kind === 'local' && current.id === p.id && 'on')} onClick={() => { onPick({ kind: 'local', id: p.id }); onClose(); }}>
                {mineUrls[p.id] ? <img src={mineUrls[p.id]} alt={p.caption || 'Foto'} /> : <Loader2 className="spin" />}
              </button>))}</div>
              : <p className="muted">Ainda não há fotos desta viagem neste aparelho. Envie uma acima ou pela aba Diário e fotos.</p>}
          </div>
        )}
        {tab === 'google' && (
          <div className="stack-sm">
            <form className="row" onSubmit={e => { e.preventDefault(); search(query); }}>
              <input id="cover-q" value={query} onChange={e => setQuery(e.target.value)} placeholder="Ex.: Tower Bridge, Londres" aria-label="Lugar para buscar fotos" />
              <button className="btn"><Search size={16} />Buscar</button>
            </form>
            {status !== 'ready' && <p className="muted">Precisa da chave do Google Maps em Ajustes.</p>}
            {busy && <p className="row muted"><Loader2 className="spin" size={16} />Buscando fotos…</p>}
            {shots && !shots.length && <p className="muted">Nenhuma foto encontrada para essa busca.</p>}
            {shots && shots.length > 0 && <div className="pick-grid">{shots.map((u, i) => (
              <button key={u} className={cls('pick', current?.kind === 'google' && current.q === query && current.idx === i && 'on')} onClick={() => { onPick({ kind: 'google', q: query, idx: i }); onClose(); }}>
                <img src={u} alt={`Foto ${i + 1} de ${query}`} loading="lazy" />
              </button>))}</div>}
          </div>
        )}
        {current && <button className="btn ghost" onClick={() => { onPick(null); onClose(); }}><Trash2 size={15} />Voltar para a capa automática</button>}
      </div>
    </div>
  );
}

export function CoverButton({ onClick, label = 'Trocar capa' }: { onClick: () => void; label?: string }) {
  return <button className="cover-btn" onClick={e => { e.preventDefault(); e.stopPropagation(); onClick(); }}><ImagePlus size={15} />{label}</button>;
}

/* ---------- contagem regressiva em dias, horas e minutos ---------- */
export function zoned(date: string, time: string, tz: string) {
  const [y, m, d] = date.split('-').map(Number); const [hh, mm] = (time || '00:00').split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess));
  const g = (t: string) => Number(parts.find(p => p.type === t)!.value);
  const asTz = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'));
  return new Date(guess - (asTz - guess));
}

export function departure(t: Trip): { at: Date; label: string } {
  const first = [...t.legs].sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || '')))[0];
  if (first && first.date === t.start) {
    const tz = cityInfo(first.from.replace(/\s*\(.*\)/, ''))?.tz || 'America/Sao_Paulo';
    return { at: zoned(first.date, first.dep || '00:00', tz), label: `${first.from} → ${first.to}${first.dep ? ' · ' + first.dep : ''}` };
  }
  return { at: zoned(t.start, '00:00', 'America/Sao_Paulo'), label: '' };
}

export function LiveCountdown({ t, big }: { t: Trip; big?: boolean }) {
  const now = useNow(1000);
  const { at } = departure(t);
  let s = Math.max(0, Math.floor((at.getTime() - now.getTime()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); const sec = s - m * 60;
  const cell = (v: number, l: string) => <span className="cd-cell"><b>{String(v).padStart(l === 'dias' ? 1 : 2, '0')}</b><small>{l}</small></span>;
  return <div className={cls('cd', big && 'cd-big')} aria-label={`Faltam ${d} dias, ${h} horas e ${m} minutos`}>{cell(d, 'dias')}{cell(h, 'horas')}{cell(m, 'min')}{cell(sec, 'seg')}</div>;
}

/* ---------- cidades: hora local e tempo agora ---------- */
export function CityTile({ trip, city, dates, onCover }: { trip: Trip; city: string; dates?: string; onCover?: () => void }) {
  const info = cityInfo(city);
  const now = useNow(30000);
  const wx = useWeather(info?.lat, info?.lng);
  const [ico, lbl] = wx ? wxLabel(wx.code, wx.day) : ['', ''];
  return (
    <div className="city-tile">
      <CoverImg cover={trip.cityCovers?.[city]} q={info?.q || city} className="city-tile-img" width={700}>
        {onCover && <CoverButton onClick={onCover} label="Capa" />}
      </CoverImg>
      <div className="city-tile-b">
        <b>{city}</b>
        {dates && <small className="mono">{dates}</small>}
        <div className="city-tile-meta">
          {info && <span className="mono">{timeIn(info.tz, now)}</span>}
          {wx && <span title={lbl}>{ico} {wx.temp}°C</span>}
        </div>
      </div>
    </div>
  );
}
