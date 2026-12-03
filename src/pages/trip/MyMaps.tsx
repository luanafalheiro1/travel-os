import { useState } from 'react';
import { ExternalLink, Layers, Plus, Trash2 } from 'lucide-react';
import { updateTrip } from '../../lib/store';
import type { Trip } from '../../types';

const midOf = (u: string) => u.match(/[?&]mid=([\w-]+)/)?.[1] || null;

/** Mapas do Google My Maps dentro da viagem (o mapa precisa estar com "qualquer pessoa com o link"). */
export default function MyMaps({ t }: { t: Trip }) {
  const maps = t.myMaps || [];
  const [url, setUrl] = useState(''); const [title, setTitle] = useState('');
  const [cur, setCur] = useState(0);
  const mid = midOf(url);
  const m = maps[Math.min(cur, maps.length - 1)];
  return (
    <section className="card pad stack">
      <h2 className="row"><Layers size={20} />Google My Maps</h2>
      {maps.length > 0 && <>
        <div className="chips-row scroll">{maps.map((x, i) => <button key={x.mid} className={'chip-btn' + (m?.mid === x.mid ? ' on' : '')} onClick={() => setCur(i)}>{x.title}</button>)}</div>
        {m && <>
          <iframe className="mymaps-frame" title={m.title} src={`https://www.google.com/maps/d/embed?mid=${m.mid}`} loading="lazy" />
          <div className="row wrap" style={{ gap: 6 }}>
            <a className="btn btn-sm" href={`https://www.google.com/maps/d/viewer?mid=${m.mid}`} target="_blank" rel="noopener"><ExternalLink size={14} />Abrir no My Maps</a>
            <span className="sp" />
            <button className="btn btn-sm btn-ghost" onClick={() => updateTrip(t.id, tr => { tr.myMaps = (tr.myMaps || []).filter(x => x.mid !== m.mid); })}><Trash2 size={14} />Tirar daqui</button>
          </div>
          <p className="muted small" style={{ margin: 0 }}>Se aparecer erro de permissão: no My Maps, toque em Compartilhar e deixe "Qualquer pessoa com o link pode ver".</p>
        </>}
      </>}
      <form className="row wrap" onSubmit={e => { e.preventDefault(); if (!mid) return; updateTrip(t.id, tr => { tr.myMaps = [...(tr.myMaps || []).filter(x => x.mid !== mid), { mid, title: title.trim() || 'Mapa ' + ((tr.myMaps?.length || 0) + 1) }]; }); setUrl(''); setTitle(''); setCur(maps.length); }}>
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Cole o link do mapa do My Maps" style={{ flex: '2 1 240px' }} />
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Nome (ex.: Londres)" maxLength={40} style={{ flex: '1 1 140px' }} />
        <button className="btn" disabled={!mid}><Plus size={15} />Adicionar</button>
      </form>
      {url && !mid && <p className="err small" style={{ margin: 0 }}>Esse link não parece de um mapa do My Maps (precisa ter "mid=").</p>}
    </section>
  );
}
