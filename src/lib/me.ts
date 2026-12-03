import { update, useDB, getDB } from './store';
import { useSync, currentEmail } from './sync';

/* Quem está usando este aparelho: vem do e-mail da conta (Luana ou Pedro) e, sem conta, da escolha feita em "Nós dois". */
const KEY = 'travelos:me';
/** Quem é quem pela conta Google (vale em todos os aparelhos, sem precisar escolher). */
const KNOWN: Record<string, string> = { 'luanafalheiro.adv@gmail.com': 'Luana', 'pedrosimoes2580@gmail.com': 'Pedro' };
const byEmail = (em: string | undefined | null, emails?: Record<string, string>) => em ? (emails?.[em] || KNOWN[em.toLowerCase()]) : undefined;
/** true quando a pessoa vem da conta conectada (aí não dá para trocar). */
export function useMeLocked() { const sync = useSync(); const db = useDB(); return !!byEmail(sync.email, db.settings.emails); }
export function getMe(): string {
  const s = getDB().settings; const people = s.people || ['Luana', 'Pedro'];
  const fromAcc = byEmail(currentEmail(), s.emails); if (fromAcc) return fromAcc;
  try { return localStorage.getItem(KEY) || people[0]; } catch { return people[0]; }
}
export function useMe(): [string, (p: string) => void] {
  const db = useDB(); const sync = useSync();
  const people = db.settings.people || ['Luana', 'Pedro'];
  const me = byEmail(sync.email, db.settings.emails) || (() => { try { return localStorage.getItem(KEY) || people[0]; } catch { return people[0]; } })();
  const set = (p: string) => {
    try { localStorage.setItem(KEY, p); } catch { /* */ }
    if (sync.email) update(d => { d.settings.emails = { ...(d.settings.emails || {}), [sync.email!]: p }; });
    else update(() => {});
  };
  return [me, set];
}
