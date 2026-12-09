import { update, useDB, getDB } from './store';
import { useSync, currentEmail } from './sync';
import { peopleOf } from '../data/seed';

/* Quem está usando este aparelho: vem da conta conectada (o vínculo e-mail → nome fica salvo nos
   dados do casal, nunca no código) e, sem conta, da escolha feita em "Nós dois". */
const KEY = 'travelos:me';
const byEmail = (em: string | undefined | null, emails?: Record<string, string>) => em ? emails?.[em] || emails?.[em.toLowerCase()] : undefined;
/** true quando a pessoa vem da conta conectada (aí não dá para trocar). */
export function useMeLocked() { const sync = useSync(); const db = useDB(); return !!byEmail(sync.email, db.settings.emails); }
/** Conta conectada que ainda não disse quem é. */
export function useNeedsWho() { const sync = useSync(); const db = useDB(); return sync.status === 'ok' && !!sync.email && !byEmail(sync.email, db.settings.emails); }
export function getMe(): string {
  const s = getDB().settings; const people = peopleOf(s);
  const fromAcc = byEmail(currentEmail(), s.emails); if (fromAcc) return fromAcc;
  try { return localStorage.getItem(KEY) || people[0]; } catch { return people[0]; }
}
export function useMe(): [string, (p: string) => void] {
  const db = useDB(); const sync = useSync();
  const people = peopleOf(db.settings);
  const me = byEmail(sync.email, db.settings.emails) || (() => { try { return localStorage.getItem(KEY) || people[0]; } catch { return people[0]; } })();
  const set = (p: string) => {
    try { localStorage.setItem(KEY, p); } catch { /* */ }
    if (sync.email) update(d => { d.settings.emails = { ...(d.settings.emails || {}), [sync.email!.toLowerCase()]: p }; });
    else update(() => {});
  };
  return [me, set];
}
