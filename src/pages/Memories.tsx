import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, ImagePlus, Loader2, X } from 'lucide-react';
import { deletePhotoBlob, photoDate, savePhotoBlob, shrinkImage, update, useDB } from '../lib/store';
import { cls, fmtShort, uid } from '../lib/util';
import type { Photo } from '../types';
import { Empty, LocalPhoto } from '../components/bits';
import { ConfirmDelete } from './trip/Tabs';
import { useToast } from '../App';

/** Todas as fotos de todas as viagens, para marcar as memórias favoritas. */
export default function Memories() {
  const db = useDB();
  const toast = useToast();
  const trips = [...db.trips].sort((a, b) => b.start.localeCompare(a.start));
  const withPhotos = trips.filter(t => db.photos.some(p => p.trip === t.id));
  const [trip, setTrip] = useState<string>('todas');
  const [onlyFav, setOnlyFav] = useState(false);
  const [target, setTarget] = useState(withPhotos[0]?.id || trips.find(t => t.status === 'Concluída')?.id || trips[0]?.id);
  const [busy, setBusy] = useState('');
  const [view, setView] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const photos = db.photos.filter(p => (trip === 'todas' || p.trip === trip) && (!onlyFav || p.fav))
    .sort((a, b) => b.day.localeCompare(a.day) || a.ts - b.ts);
  const groups = trips.map(t => ({ t, days: [...new Set(photos.filter(p => p.trip === t.id).map(p => p.day))].sort() })).filter(g => g.days.length);
  const flat = groups.flatMap(g => g.days.flatMap(d => photos.filter(p => p.trip === g.t.id && p.day === d)));

  const upload = async (files: File[]) => {
    const t = db.trips.find(x => x.id === target); if (!t) return;
    let ok = 0;
    for (const f of files) {
      setBusy(`Guardando ${ok + 1} de ${files.length}…`);
      try {
        const exif = await photoDate(f);
        const day = exif && exif >= t.start && exif <= t.end ? exif : t.start;
        const id = uid();
        await savePhotoBlob(id, await shrinkImage(f));
        update(d => d.photos.push({ id, trip: t.id, day, caption: '', ts: Date.now() }));
        ok++;
      } catch { toast('Uma das fotos não pôde ser guardada.'); }
    }
    setBusy(''); if (ok) { toast(`${ok} ${ok === 1 ? 'foto guardada' : 'fotos guardadas'} em ${t.name}`); setTrip(t.id); }
  };

  return (
    <div className="stack-lg">
      <div className="row wrap">
        <div><span className="eyebrow">{db.settings.spaceName || 'PeLu pelo Mundo'}</span><h1>Memórias</h1><p className="muted">As fotos de todas as viagens. Toque no coração para marcar as favoritas: elas aparecem na retrospectiva.</p></div>
        <span className="sp" />
        <div className="row wrap">
          <label className="f">Guardar em<select value={target} onChange={e => setTarget(e.target.value)}>{trips.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <button className="btn btn-primary" style={{ alignSelf: 'end' }} disabled={!!busy} onClick={() => fileRef.current?.click()}>{busy ? <Loader2 className="spin" size={16} /> : <ImagePlus size={16} />}{busy || 'Adicionar fotos'}</button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={e => { const fs = [...(e.target.files || [])]; e.target.value = ''; upload(fs); }} />
        </div>
      </div>
      <div className="chips-row scroll">
        <button className={cls('chip-btn', trip === 'todas' && 'on')} onClick={() => setTrip('todas')}>Todas <small>{db.photos.length}</small></button>
        {trips.map(t => { const n = db.photos.filter(p => p.trip === t.id).length; return <button key={t.id} className={cls('chip-btn', trip === t.id && 'on')} onClick={() => setTrip(t.id)}>{t.name} <small>{n}</small></button>; })}
        <button className={cls('chip-btn', onlyFav && 'on')} onClick={() => setOnlyFav(!onlyFav)}><Heart size={13} /> Favoritas <small>{db.photos.filter(p => p.fav).length}</small></button>
      </div>
      <p className="muted small">As fotos ficam neste aparelho, em tamanho otimizado. A data da foto decide o dia em que ela entra; se a foto não tiver data, vai para o primeiro dia da viagem e dá para mudar depois.</p>

      {!flat.length && <Empty title={onlyFav ? 'Nenhuma favorita ainda' : 'Nenhuma foto ainda'}>{onlyFav ? 'Abra uma foto e toque no coração.' : 'Escolha a viagem em "Guardar em" e adicione as fotos, inclusive as da viagem antiga.'}</Empty>}
      {groups.map(g => (
        <section key={g.t.id} className="stack">
          <div className="row"><h2>{g.t.name}</h2><span className="sp" /><Link className="btn btn-sm" to={`/viagem/${g.t.id}/retro`}>Retrospectiva</Link></div>
          {g.days.map(d => {
            const ps = photos.filter(p => p.trip === g.t.id && p.day === d);
            const city = g.t.days.find(x => x.date === d)?.city;
            return (
              <div key={d} className="stack-sm">
                <small className="eyebrow">{fmtShort(d)}{city ? ' · ' + city : ''}</small>
                <div className="mem-grid">{ps.map(p => <MemTile key={p.id} p={p} onOpen={() => setView(p.id)} />)}</div>
              </div>
            );
          })}
        </section>
      ))}
      {view && <Viewer list={flat} id={view} onMove={setView} onClose={() => setView(null)} />}
    </div>
  );
}

export function MemTile({ p, onOpen }: { p: Photo; onOpen: () => void }) {
  return (
    <div className="mem">
      <LocalPhoto id={p.id} alt={p.caption} onClick={onOpen} />
      <button className={cls('mem-fav', p.fav && 'on')} aria-label={p.fav ? 'Tirar das favoritas' : 'Marcar como favorita'} aria-pressed={!!p.fav}
        onClick={() => update(d => { const x = d.photos.find(y => y.id === p.id); if (x) x.fav = !x.fav; })}><Heart size={16} fill={p.fav ? 'currentColor' : 'none'} /></button>
      {p.caption && <span className="mem-cap">{p.caption}</span>}
    </div>
  );
}

export function Viewer({ list, id, onMove, onClose }: { list: Photo[]; id: string; onMove: (id: string) => void; onClose: () => void }) {
  const db = useDB();
  const k = list.findIndex(p => p.id === id);
  const p = db.photos.find(x => x.id === id);
  const t = db.trips.find(x => x.id === p?.trip);
  const go = (n: number) => { const x = list[(k + n + list.length) % list.length]; if (x) onMove(x.id); };
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });
  if (!p) return null;
  const set = (fn: (x: Photo) => void) => update(d => { const x = d.photos.find(y => y.id === p.id); if (x) fn(x); });
  return (
    <div className="lightbox" onClick={onClose}>
      <div className="lb-in" onClick={e => e.stopPropagation()}>
        <div className="lb-stage">
          {list.length > 1 && <button className="lb-nav l" onClick={() => go(-1)} aria-label="Foto anterior"><ChevronLeft size={22} /></button>}
          <LocalPhoto key={p.id} id={p.id} alt={p.caption} className="lb-img" />
          {list.length > 1 && <button className="lb-nav r" onClick={() => go(1)} aria-label="Próxima foto"><ChevronRight size={22} /></button>}
        </div>
        <input key={'c' + p.id} defaultValue={p.caption} maxLength={300} placeholder="Legenda (o que estava acontecendo?)" onBlur={e => set(x => { x.caption = e.target.value; })} aria-label="Legenda" />
        <div className="row wrap">
          <button className={cls('btn', p.fav && 'btn-primary')} onClick={() => set(x => { x.fav = !x.fav; })}><Heart size={15} fill={p.fav ? 'currentColor' : 'none'} />{p.fav ? 'Favorita' : 'Favoritar'}</button>
          {t && <select value={p.day} onChange={e => set(x => { x.day = e.target.value; })} aria-label="Dia da foto">{t.days.map(x => <option key={x.date} value={x.date}>{fmtShort(x.date)}{x.city ? ' · ' + x.city : ''}</option>)}</select>}
          <span className="sp" />
          <small className="muted">{k + 1} de {list.length}</small>
          <ConfirmDelete onConfirm={async () => { const next = list[k + 1] || list[k - 1]; await deletePhotoBlob(p.id); update(d => { d.photos = d.photos.filter(x => x.id !== p.id); }); next ? onMove(next.id) : onClose(); }} />
          <button className="btn" onClick={onClose}><X size={15} />Fechar</button>
        </div>
      </div>
    </div>
  );
}
