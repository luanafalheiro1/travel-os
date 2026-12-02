import { update, useDB, getDB } from './store';
import { useSync, currentEmail } from './sync';

/* Quem está usando este aparelho: vem do e-mail da conta (Luana ou Pedro) e, sem conta, da escolha feita em "Nós dois". */
const KEY = 'travelos:me';
export function getMe(): string {
  const s = getDB().settings; const people = s.people || ['Luana', 'Pedro'];
  const em = currentEmail(); if (em && s.emails?.[em]) return s.emails[em];
  try { return localStorage.getItem(KEY) || people[0]; } catch { return people[0]; }
}
export function useMe(): [string, (p: string) => void] {
  const db = useDB(); const sync = useSync();
  const people = db.settings.people || ['Luana', 'Pedro'];
  const me = (sync.email && db.settings.emails?.[sync.email]) || (() => { try { return localStorage.getItem(KEY) || people[0]; } catch { return people[0]; } })();
  const set = (p: string) => {
    try { localStorage.setItem(KEY, p); } catch { /* */ }
    if (sync.email) update(d => { d.settings.emails = { ...(d.settings.emails || {}), [sync.email!]: p }; });
    else update(() => {});
  };
  return [me, set];
}
