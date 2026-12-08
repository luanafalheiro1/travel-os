/* Desenhos fofos e cores de cada lugar, para o PDF do roteiro. Tudo desenhado aqui (SVG), sem imagem de fora. */
import type { ReactElement } from 'react';

const S = (w: number, h: number, body: string) => (p: { size?: number }) =>
  <svg viewBox={`0 0 ${w} ${h}`} style={{ width: p.size || 30, height: 'auto' }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: body }} />;

export const ART: Record<string, (p: { size?: number }) => ReactElement> = {
  lemon: S(60, 44, '<ellipse cx="30" cy="24" rx="22" ry="16" fill="#F6D64A" stroke="#D9A441" stroke-width="2"/><ellipse cx="22" cy="19" rx="6" ry="3" fill="#FFF3A8"/><path d="M30 8 q6 -8 16 -6 q-4 9 -16 6z" fill="#5FA66E"/>'),
  vespa: S(80, 50, '<circle cx="18" cy="38" r="8" fill="#2B2A33"/><circle cx="62" cy="38" r="8" fill="#2B2A33"/><circle cx="18" cy="38" r="3" fill="#ddd"/><circle cx="62" cy="38" r="3" fill="#ddd"/><path d="M12 34 q4 -16 20 -14 h14 q10 0 14 -10 l4 0 q-2 10 4 24 h-50z" fill="#8FC7D9"/><path d="M58 10 l6 -6 h6" stroke="#2B2A33" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="26" y="16" width="16" height="5" rx="2.5" fill="#C2577A"/>'),
  boat: S(70, 44, '<path d="M8 28 h54 l-8 10 h-38z" fill="#C2577A"/><rect x="24" y="16" width="20" height="12" rx="2" fill="#fff" stroke="#2B2A33" stroke-width="2"/><rect x="29" y="8" width="6" height="8" fill="#2B2A33"/><path d="M2 42 q8 -5 16 0 t16 0 t16 0 t16 0" stroke="#7DB7D6" stroke-width="3" fill="none"/>'),
  sun: S(40, 40, '<circle cx="20" cy="20" r="9" fill="#F2B84B"/><g stroke="#F2B84B" stroke-width="3" stroke-linecap="round"><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5L32 32M8 32l3.5-3.5M28.5 11.5L32 8"/></g>'),
  gelato: S(40, 52, '<path d="M10 22 L20 50 L30 22z" fill="#E2B272" stroke="#B9874A" stroke-width="2"/><circle cx="20" cy="16" r="11" fill="#F7B6C8"/><circle cx="14" cy="20" r="6" fill="#FDE7A8"/><circle cx="26" cy="20" r="6" fill="#BFE3C9"/>'),
  pizza: S(44, 44, '<path d="M22 4 L40 38 Q22 44 4 38 Z" fill="#F2C46B" stroke="#C98A2B" stroke-width="2"/><circle cx="22" cy="20" r="3.5" fill="#C2413A"/><circle cx="16" cy="31" r="3.5" fill="#C2413A"/><circle cx="28" cy="32" r="3.5" fill="#C2413A"/>'),
  eiffel: S(40, 60, '<path d="M20 2 L23 20 L28 38 L36 58 H28 Q20 46 12 58 H4 L12 38 L17 20 Z" fill="#2E3A6B"/><rect x="11" y="36" width="18" height="3" fill="#2E3A6B"/><rect x="15" y="19" width="10" height="2.5" fill="#2E3A6B"/><path d="M16 58 Q20 50 24 58" fill="#FFFDF9"/>'),
  croissant: S(56, 36, '<path d="M4 26 Q8 8 28 6 Q48 8 52 26 Q44 30 40 22 Q34 28 28 20 Q22 28 16 22 Q12 30 4 26z" fill="#E9B45E" stroke="#B9803A" stroke-width="2" stroke-linejoin="round"/>'),
  bus: S(60, 48, '<rect x="4" y="4" width="52" height="34" rx="5" fill="#D7383B"/><rect x="9" y="9" width="10" height="8" rx="1.5" fill="#CFE6F2"/><rect x="22" y="9" width="10" height="8" rx="1.5" fill="#CFE6F2"/><rect x="35" y="9" width="10" height="8" rx="1.5" fill="#CFE6F2"/><rect x="9" y="22" width="10" height="8" rx="1.5" fill="#CFE6F2"/><rect x="22" y="22" width="10" height="8" rx="1.5" fill="#CFE6F2"/><rect x="35" y="22" width="16" height="12" rx="1.5" fill="#CFE6F2"/><circle cx="15" cy="40" r="5" fill="#2B2A33"/><circle cx="45" cy="40" r="5" fill="#2B2A33"/>'),
  bigben: S(30, 64, '<rect x="8" y="16" width="14" height="46" fill="#C99A5B"/><path d="M6 16 L15 2 L24 16z" fill="#7A5B3A"/><circle cx="15" cy="24" r="5" fill="#FFFDF9" stroke="#7A5B3A" stroke-width="1.5"/><path d="M15 24 v-3 M15 24 h2" stroke="#2B2A33" stroke-width="1.2"/><g fill="#7A5B3A"><rect x="10" y="34" width="3" height="6"/><rect x="17" y="34" width="3" height="6"/><rect x="10" y="46" width="3" height="6"/><rect x="17" y="46" width="3" height="6"/></g>'),
  tea: S(52, 40, '<path d="M6 12 h30 v12 q0 12 -15 12 q-15 0 -15 -12z" fill="#F7B6C8" stroke="#C2577A" stroke-width="2"/><path d="M36 15 q10 0 8 8 q-2 6 -8 5" fill="none" stroke="#C2577A" stroke-width="2.5"/><path d="M14 8 q-3 -4 0 -7 M22 8 q-3 -4 0 -7" stroke="#B5ACA6" stroke-width="2" fill="none"/>'),
  flamenco: S(40, 40, '<circle cx="20" cy="20" r="14" fill="#D7383B"/><path d="M20 6 q6 8 0 14 q-6 6 0 14" stroke="#F6D64A" stroke-width="3" fill="none"/><circle cx="20" cy="20" r="3" fill="#F6D64A"/>'),
  churros: S(56, 40, '<path d="M6 34 Q20 6 44 8" stroke="#D9A441" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 36 Q26 14 50 16" stroke="#E9B45E" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="36" y="24" width="16" height="12" rx="3" fill="#7A4A2B"/>'),
  colosseum: S(70, 44, '<path d="M4 40 V14 Q35 2 66 10 V40z" fill="#E8C39A" stroke="#B9874A" stroke-width="2"/><g fill="#B9874A">' + [10, 20, 30, 40, 50].map(x => `<rect x="${x}" y="18" width="6" height="8" rx="3"/><rect x="${x}" y="30" width="6" height="8" rx="3"/>`).join('') + '</g>'),
  duomo: S(60, 50, '<rect x="6" y="26" width="48" height="22" fill="#F3D9C0" stroke="#C98A5A" stroke-width="2"/><path d="M14 26 Q30 2 46 26z" fill="#C2613F"/><rect x="28" y="4" width="4" height="8" fill="#C2613F"/><g fill="#C98A5A"><rect x="12" y="32" width="5" height="10" rx="2.5"/><rect x="27" y="32" width="6" height="14" rx="3"/><rect x="43" y="32" width="5" height="10" rx="2.5"/></g>'),
  tulip: S(36, 56, '<path d="M18 56 V26" stroke="#4F8A6B" stroke-width="3"/><path d="M18 40 q-12 -2 -12 -12 q10 2 12 12z" fill="#5FA66E"/><path d="M8 10 q0 16 10 18 q10 -2 10 -18 l-5 6 l-5 -10 l-5 10z" fill="#E8734A"/>'),
  bike: S(70, 44, '<circle cx="16" cy="30" r="11" fill="none" stroke="#2B2A33" stroke-width="3"/><circle cx="54" cy="30" r="11" fill="none" stroke="#2B2A33" stroke-width="3"/><path d="M16 30 L28 12 H46 L54 30 M28 12 L36 30 H16 M44 6 h8" stroke="#E8734A" stroke-width="3" fill="none" stroke-linejoin="round"/><rect x="24" y="8" width="10" height="4" rx="2" fill="#2B2A33"/>'),
  waffle: S(48, 40, '<rect x="4" y="6" width="40" height="30" rx="6" fill="#E9B45E" stroke="#B9803A" stroke-width="2"/><g stroke="#B9803A" stroke-width="2"><path d="M4 16h40M4 26h40M14 6v30M24 6v30M34 6v30"/></g><path d="M8 4 q10 -6 32 0 q-4 6 -16 4 q-12 2 -16 -4z" fill="#FFFDF9"/>'),
  beer: S(40, 50, '<rect x="6" y="14" width="22" height="32" rx="3" fill="#F2B84B" stroke="#B9803A" stroke-width="2"/><path d="M28 20 h6 q4 0 4 4 v8 q0 4 -4 4 h-6" fill="none" stroke="#B9803A" stroke-width="2.5"/><path d="M4 14 q2 -8 8 -6 q4 -6 10 -2 q8 -2 8 8z" fill="#FFFDF9" stroke="#E8DDD1" stroke-width="1.5"/>'),
  gondola: S(80, 36, '<path d="M4 22 Q40 34 76 14 L74 22 Q40 40 6 26z" fill="#2B2A33"/><path d="M50 4 L40 30" stroke="#7A5B3A" stroke-width="2.5"/><path d="M2 34 q8 -4 16 0 t16 0 t16 0 t16 0 t14 0" stroke="#7DB7D6" stroke-width="3" fill="none"/>'),
  mountain: S(70, 44, '<path d="M2 42 L24 10 L36 26 L46 14 L68 42z" fill="#8FB5C9"/><path d="M24 10 L30 19 L26 18 L22 22 L18 18z M46 14 L51 21 L47 20 L43 22z" fill="#FFFDF9"/><path d="M2 42 h66" stroke="#5FA66E" stroke-width="4"/>'),
  train: S(70, 44, '<rect x="6" y="6" width="58" height="26" rx="8" fill="#C2413A"/><rect x="12" y="11" width="12" height="9" rx="2" fill="#CFE6F2"/><rect x="28" y="11" width="12" height="9" rx="2" fill="#CFE6F2"/><rect x="44" y="11" width="12" height="9" rx="2" fill="#CFE6F2"/><circle cx="18" cy="36" r="4" fill="#2B2A33"/><circle cx="52" cy="36" r="4" fill="#2B2A33"/><path d="M2 42 h66" stroke="#7A7280" stroke-width="2"/>'),
  ball: S(40, 40, '<circle cx="20" cy="20" r="16" fill="#FFFDF9" stroke="#2B2A33" stroke-width="2"/><path d="M20 12 l7 5 -3 8 h-8 l-3 -8z" fill="#2B2A33"/>'),
  castle: S(60, 50, '<path d="M6 48 V18 h6 v-6 h6 v6 h6 v-10 h12 v10 h6 v-6 h6 v6 h6 v30z" fill="#9C8F86"/><rect x="25" y="32" width="10" height="16" rx="5" fill="#5B514B"/>'),
  heart: S(40, 36, '<path d="M20 34 C4 22 2 14 6 8 C10 2 18 4 20 10 C22 4 30 2 34 8 C38 14 36 22 20 34z" fill="#F7B6C8" stroke="#C2577A" stroke-width="2"/>'),
  fork: S(30, 40, '<path d="M8 2 v12 q0 5 4 6 v18 M4 2 v10 M12 2 v10 M22 2 q-6 8 -2 18 h2 v18" stroke="#9E3F60" stroke-width="2.6" fill="none" stroke-linecap="round"/>'),
  plane: S(60, 40, '<path d="M4 22 L56 14 Q60 14 58 18 L10 30z" fill="#8FC7D9"/><path d="M26 18 L18 4 H24 L38 16z M22 26 L16 36 H22 L32 24z" fill="#5E9FC4"/>'),
};

/** Cor das letras do título, ícones dos lados e cor de destaque de cada lugar. */
interface Look { letters: string[]; icons: string[]; accent: string; soft: string; eat: string; aka?: string[] }
const LOOK: Record<string, Look> = {
  'Madri': { letters: ['#C2413A', '#E8A23A'], icons: ['flamenco', 'churros'], accent: '#C2413A', soft: '#FBE4E2', eat: 'churros' },
  'Londres': { letters: ['#2E4E9E'], icons: ['bus', 'bigben'], accent: '#2E4E9E', soft: '#E3EAF7', eat: 'tea' },
  'Paris': { letters: ['#2E3A6B', '#2E3A6B', '#C2413A'], icons: ['eiffel', 'croissant'], accent: '#2E3A6B', soft: '#E6E8F3', eat: 'croissant' },
  'Costa Amalfitana': { letters: ['#4F8A6B', '#E8A23A'], icons: ['lemon', 'vespa'], accent: '#4F8A6B', soft: '#E2EFE7', eat: 'pizza', aka: ['Sorrento', 'Positano', 'Capri', 'Nápoles', 'Amalfi', 'Ravello'] },
  'Roma': { letters: ['#3F7A5C', '#B5ACA6', '#C2413A'], icons: ['colosseum', 'gelato'], accent: '#8C2F2B', soft: '#F6E4DF', eat: 'gelato' },
  'Florença': { letters: ['#C2613F'], icons: ['duomo', 'gelato'], accent: '#C2613F', soft: '#F8E5DA', eat: 'gelato' },
  'Amsterdã': { letters: ['#E8734A'], icons: ['tulip', 'bike'], accent: '#D9622F', soft: '#FBE6DA', eat: 'beer' },
  'Bruxelas': { letters: ['#2B2A33', '#E8A23A', '#C2413A'], icons: ['waffle', 'beer'], accent: '#B9803A', soft: '#FBEBD5', eat: 'waffle', aka: ['Bruges', 'Gante'] },
  'Bruges': { letters: ['#8C2F2B', '#E8A23A'], icons: ['beer', 'waffle'], accent: '#8C2F2B', soft: '#FBEBD5', eat: 'waffle' },
  'Milão': { letters: ['#3F7A5C', '#C2413A'], icons: ['duomo', 'pizza'], accent: '#3F7A5C', soft: '#E2EFE7', eat: 'pizza' },
  'Lago di Como': { letters: ['#2F6F9F'], icons: ['boat', 'sun'], accent: '#2F6F9F', soft: '#E1EEF7', eat: 'gelato' },
  'Veneza': { letters: ['#2F6F9F', '#C2577A'], icons: ['gondola', 'gelato'], accent: '#2F6F9F', soft: '#E1EEF7', eat: 'pizza' },
  'St. Moritz': { letters: ['#C2413A', '#2B2A33'], icons: ['train', 'mountain'], accent: '#C2413A', soft: '#FBE4E2', eat: 'gelato' },
  'Manchester': { letters: ['#C2413A', '#5E9FC4'], icons: ['ball', 'train'], accent: '#C2413A', soft: '#FBE4E2', eat: 'beer' },
  'Edimburgo': { letters: ['#2E4E9E'], icons: ['castle', 'tea'], accent: '#2E4E9E', soft: '#E3EAF7', eat: 'tea' },
  'Rio': { letters: ['#3F7A5C', '#E8A23A'], icons: ['plane', 'sun'], accent: '#3F7A5C', soft: '#E2EFE7', eat: 'gelato' },
};
const DEF: Look = { letters: ['#C2577A', '#D9A441'], icons: ['heart', 'sun'], accent: '#C2577A', soft: '#F7E3EA', eat: 'gelato' };
export const look = (city: string): Look => LOOK[city] || DEF;
/** nomes que contam como "esta cidade" (ex.: Sorrento e Capri dentro de Costa Amalfitana) */
export const sameCity = (section: string, c: string) => c === section || !!look(section).aka?.includes(c) || !!look(c).aka?.includes(section);

export function Wordmark({ city, size = 'big' }: { city: string; size?: 'big' | 'small' }) {
  const L = look(city);
  const A = ART[L.icons[0]] || ART.heart, B = ART[L.icons[1]] || ART.sun;
  const words = city.toUpperCase().split(' ');
  let i = 0;
  // uma palavra: as letras alternam as cores; várias palavras: cada palavra numa cor
  const color = (w: number) => words.length > 1 ? L.letters[w % L.letters.length] : L.letters[(i++) % L.letters.length];
  return (
    <div className={'rp-wm ' + size}>
      <A size={size === 'big' ? 40 : 26} />
      <h1>{words.map((w, wi) => <span key={wi} className="rp-word">{[...w].map((ch, k) => <span key={k} style={{ color: color(wi) }}>{ch}</span>)}</span>)}</h1>
      <B size={size === 'big' ? 40 : 26} />
    </div>
  );
}
