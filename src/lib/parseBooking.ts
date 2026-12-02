/* Lê o texto de uma confirmação de reserva (e-mail colado ou PDF) e tenta achar
   hotel, datas, horários, número de confirmação, preço e trechos de voo/trem.
   É heurístico: o resultado sempre passa pela revisão de quem está lançando. */

import type { Currency } from '../types';

export interface ParsedLeg { date?: string; dep?: string; arr?: string; arrDate?: string; from?: string; to?: string; fromCode?: string; toCode?: string; number?: string; mode: string; company?: string }
export interface ParsedBooking {
  kind: 'stay' | 'legs' | 'unknown';
  name?: string; address?: string; checkin?: string; checkout?: string; timeIn?: string; timeOut?: string;
  conf?: string; pin?: string; price?: { value: number; currency: Currency }; provider?: string;
  legs: ParsedLeg[];
}

const MONTHS: [RegExp, number][] = [
  [/^(jan|janeiro|january|januari|janvier|gennaio|enero|januar)\.?$/i, 1],
  [/^(fev|feb|fevereiro|february|februari|f[ée]vrier|febbraio|febrero|februar)\.?$/i, 2],
  [/^(mar|mar[çc]o|march|maart|mars|marzo|m[äa]rz)\.?$/i, 3],
  [/^(abr|apr|abril|april|avril|aprile)\.?$/i, 4],
  [/^(mai|may|maio|mei|maggio|mayo)\.?$/i, 5],
  [/^(jun|junho|june|juni|juin|giugno|junio)\.?$/i, 6],
  [/^(jul|julho|july|juli|juillet|luglio|julio)\.?$/i, 7],
  [/^(ago|aug|agosto|august|augustus|ao[ûu]t)\.?$/i, 8],
  [/^(set|sep|sept|setembro|september|septembre|settembre|septiembre)\.?$/i, 9],
  [/^(out|oct|okt|outubro|october|oktober|octobre|ottobre|octubre)\.?$/i, 10],
  [/^(nov|novembro|november|novembre|noviembre)\.?$/i, 11],
  [/^(dez|dec|dezembro|december|d[ée]cembre|dicembre|diciembre|dezember)\.?$/i, 12],
];
const monthOf = (w: string) => MONTHS.find(([r]) => r.test(w.trim()))?.[1];
const MONTH_WORD = '(?:jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|okt|nov|dez|dec)[a-zçéûäô]*\\.?';
const pad = (n: number) => String(n).padStart(2, '0');

/** Escolhe o ano: o informado, ou o que deixa a data mais perto da viagem. */
function withYear(d: number, m: number, y: number | undefined, ref: string): string {
  if (y) return `${y < 100 ? 2000 + y : y}-${pad(m)}-${pad(d)}`;
  const ry = +ref.slice(0, 4);
  const cands = [ry - 1, ry, ry + 1].map(yy => `${yy}-${pad(m)}-${pad(d)}`);
  const t = new Date(ref).getTime();
  return cands.sort((a, b) => Math.abs(new Date(a).getTime() - t) - Math.abs(new Date(b).getTime() - t))[0];
}

/** Todas as datas encontradas numa linha, na ordem. */
function datesIn(line: string, ref: string): string[] {
  const out: { i: number; v: string }[] = [];
  const re1 = new RegExp(`\\b(\\d{1,2})(?:\\s+de)?\\s+(${MONTH_WORD})(?:\\s+(?:de\\s+)?(\\d{4}))?`, 'gi');
  for (const m of line.matchAll(re1)) { const mo = monthOf(m[2]); if (mo && +m[1] >= 1 && +m[1] <= 31) out.push({ i: m.index!, v: withYear(+m[1], mo, m[3] ? +m[3] : undefined, ref) }); }
  const re2 = new RegExp(`\\b(${MONTH_WORD})\\s+(\\d{1,2}),?(?:\\s+(\\d{4}))?`, 'gi');
  for (const m of line.matchAll(re2)) { const mo = monthOf(m[1]); if (mo && +m[2] >= 1 && +m[2] <= 31 && !out.some(o => Math.abs(o.i - m.index!) < 4)) out.push({ i: m.index!, v: withYear(+m[2], mo, m[3] ? +m[3] : undefined, ref) }); }
  for (const m of line.matchAll(/\b(\d{1,2})[./](\d{1,2})[./](\d{2,4})\b/g)) { if (+m[2] <= 12 && +m[1] <= 31) out.push({ i: m.index!, v: withYear(+m[1], +m[2], +m[3], ref) }); }
  for (const m of line.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) out.push({ i: m.index!, v: `${m[1]}-${m[2]}-${m[3]}` });
  return out.sort((a, b) => a.i - b.i).map(o => o.v);
}
const timesIn = (line: string) => [...line.matchAll(/\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/g)].map(m => `${pad(+m[1])}:${m[2]}`);

/** Valores com moeda: "€ 541,68", "£135", "R$ 3.473,48", "EUR 30.00", "1.026 BRL". */
function moneyIn(line: string): { value: number; currency: Currency }[] {
  const cur = (s: string): Currency | null => /R\$|BRL/i.test(s) ? 'BRL' : /€|EUR/i.test(s) ? 'EUR' : /£|GBP/i.test(s) ? 'GBP' : /CHF/i.test(s) ? 'CHF' : /US\$|USD|\$/i.test(s) ? 'USD' : null;
  const num = (s: string) => { let n = s.replace(/[^\d.,]/g, ''); if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, '').replace(',', '.'); else if (/\.\d{1,2}$/.test(n)) n = n.replace(/,/g, ''); else n = n.replace(/[.,]/g, ''); return parseFloat(n); };
  const out: { value: number; currency: Currency }[] = [];
  for (const m of line.matchAll(/(R\$|US\$|€|£|\$|EUR|GBP|BRL|CHF|USD)\s*\**\s*(\d[\d.,]*\d|\d)/gi)) { const c = cur(m[1]); const v = num(m[2]); if (c && v > 0) out.push({ value: v, currency: c }); }
  for (const m of line.matchAll(/(\d[\d.,]*\d|\d)\s*(EUR|GBP|BRL|CHF|USD|€|£)\b/gi)) { const c = cur(m[2]); const v = num(m[1]); if (c && v > 0) out.push({ value: v, currency: c }); }
  return out;
}

const CONF_LABEL = /(confirmation number|n[úu]mero (?:de|da) (?:confirma[çc][ãa]o|reserva)|numero di conferma|num[ée]ro de confirmation|bevestigingsnummer|buchungsnummer|best[äa]tigungsnummer|refer[êe]ncia da reserva|booking reference|reservation code|c[óo]digo (?:de|da) reserva|localizador|record locator|booking number|reservation number|confirma[çc][ãa]o|dnr|pnr)/i;
const PIN_LABEL = /(pin code|c[óo]digo pin|codice pin|code confidentiel|pincode|pin)\b/i;
const ADDR_LABEL = /^(address|endere[çc]o|adres|adresse|indirizzo|direcci[óo]n)\s*:\s*/i;
const IN_LABEL = /^(check-?in|entrada|arriv[ée]e|arrivo|inchecken|anreise|llegada)\b/i;
const PLACE_HINT = /(airport|aeroporto|aeropuerto|a[ée]roport|luchthaven|flughafen|\bapt\b|station|esta[çc][ãa]o|stazione|gare|centraal|central|zuid|midi|terminal)/i;
const TRAIN_HINT = /(\btrain\b|\btrem\b|treno|\bzug\b|trein|eurostar|thalys|\bns\b|sncb|trenitalia|italo|\bice\b|renfe|sbb|\bciv\b)/i;
const STAY_HINT = /(check-?in|check-?out|hospedagem|accommodation|hotel|hostel|apartamento|airbnb|booking\.com|quarto|room|chambre|camera|kamer|noites|nights|nuits|notti)/i;
const AIRLINE_HINT = /(voo|flight|vuelo|vol\b|volo|airline|companhia a[ée]rea|boarding|embarque|aeroporto|airport)/i;

export function parseBooking(raw: string, ref: string): ParsedBooking {
  const text = raw.replace(/\r/g, '').replace(/ /g, ' ');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const all = lines.join('\n');
  const r: ParsedBooking = { kind: 'unknown', legs: [] };

  // provedor
  r.provider = /booking\.com/i.test(all) ? 'Booking.com' : /airbnb/i.test(all) ? 'Airbnb' : /omio/i.test(all) ? 'Omio' : /expedia/i.test(all) ? 'Expedia' : /hotels\.com/i.test(all) ? 'Hotels.com' : /decolar/i.test(all) ? 'Decolar' : undefined;

  // confirmação e PIN (o valor pode vir na mesma linha ou na seguinte)
  for (let i = 0; i < lines.length && !r.conf; i++) {
    const l = lines[i]; const m = l.match(CONF_LABEL); if (!m) continue;
    const after = l.slice(m.index! + m[0].length).replace(/^[\s:#º°.\-\\]*(?:(?:do\s+)?(?:bilhete|booking|reserva)\s*)?[:#]?\s*/i, '');
    const cand = (after.match(/[A-Z0-9][A-Z0-9.\-]{3,}/i) || (lines[i + 1] || '').match(/^[A-Z0-9][A-Z0-9.\-]{3,}$/i))?.[0];
    if (cand && /\d|^[A-Z]{5,8}$/.test(cand) && !/^(number|n[úu]mero|code)$/i.test(cand)) r.conf = cand.replace(/[.\-]$/, '');
  }
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(PIN_LABEL); if (!m || CONF_LABEL.test(lines[i]) && !/pin/i.test(m[0])) continue;
    const v = (lines[i].slice(m.index! + m[0].length).match(/\d{4,6}/) || (lines[i + 1] || '').match(/^\d{4,6}$/))?.[0];
    if (v) { r.pin = v; break; }
  }

  // preço: prefere a moeda local (não BRL) e o maior valor perto de "total/preço"
  const prices: { value: number; currency: Currency; w: number }[] = [];
  const hdr = lines.findIndex(l => /^(price|pre[çc]o|prezzo|prix|tarif|prijs|preis|precio|valor total|total)$/i.test(l));
  lines.forEach((l, i) => {
    if (/(imposto|\btax|taxe|iss\b|vat|tva|iva|btw|taxa|cancel|annul|no-show|frais|\bfee|kosten|costo|deposit|cau[çc][ãa]o)/i.test(l) && !/total/i.test(l)) return;
    const near = lines.slice(Math.max(0, i - 4), i + 1).join(' ');
    const w = (hdr >= 0 && i > hdr && i < hdr + 25 ? 2 : 0) + (/(total|pre[çc]o|price|prezzo|prix|tarif|prijs|valor|amount|moeda da acomoda|property currency)/i.test(near) ? 1 : 0);
    moneyIn(l).forEach(p => prices.push({ ...p, w }));
  });
  const nonBrl = prices.filter(p => p.currency !== 'BRL');
  const pool = nonBrl.length ? nonBrl : prices;
  if (pool.length) { const best = [...pool].sort((a, b) => b.w - a.w || b.value - a.value)[0]; r.price = { value: best.value, currency: best.currency }; }

  // ---------- hospedagem ----------
  const ai = lines.findIndex(l => ADDR_LABEL.test(l));
  if (ai >= 0) {
    r.address = lines[ai].replace(ADDR_LABEL, '');
    if (lines[ai + 1] && !/:/.test(lines[ai + 1]) && /,|\d/.test(lines[ai + 1]) && lines[ai + 1].length < 80) r.address += ' ' + lines[ai + 1];
    const prev = lines[ai - 1];
    if (prev && !CONF_LABEL.test(prev) && !PIN_LABEL.test(prev) && !moneyIn(prev).length && !/:\s/.test(prev) && prev.length < 90) r.name = prev;
  }
  const mName = all.match(/(?:reserva (?:em|no|na|para)|booking (?:at|for)|stay at|hospedagem (?:em|no|na)|your reservation at)\s+([^\n.!]{3,80}?)(?:\s+(?:est[áa]|is|foi|has)(?=\s|$)|[.!\n])/i);
  if (mName && (!r.name || !ai)) r.name = mName[1].trim();

  // datas de entrada e saída
  const ii = lines.findIndex(l => IN_LABEL.test(l));
  if (ii >= 0) {
    // 1) "Check-in: sex, 22 de abr de 2027" e "Check-out: ..."
    const din = datesIn(lines[ii], ref)[0] || datesIn(lines[ii + 1] || '', ref)[0];
    const oi = lines.findIndex((l, k) => k > ii && /^(check-?out|sa[íi]da|d[ée]part|partenza|uitchecken|abreise|salida)\b/i.test(l));
    const dout = oi >= 0 ? (datesIn(lines[oi], ref)[0] || datesIn(lines[oi + 1] || '', ref)[0]) : undefined;
    if (din && dout && din !== dout) { r.checkin = din; r.checkout = dout; }
    // 2) layout do PDF da Booking: números dos dias e meses soltos, em linhas separadas
    if (!r.checkin) {
      const win = lines.slice(ii, ii + 18);
      const days = win.filter(l => /^\d{1,2}$/.test(l)).map(Number).filter(n => n >= 1 && n <= 31);
      const mos = win.map(l => monthOf(l)).filter((x): x is number => !!x);
      if (days.length >= 2 && mos.length >= 2) {
        r.checkin = withYear(days[0], mos[0], undefined, ref);
        let co = withYear(days[1], mos[1], undefined, ref); if (co <= r.checkin) co = withYear(days[1], mos[1], +r.checkin.slice(0, 4) + 1, ref);
        r.checkout = co;
      }
    }
    const tw = lines.slice(ii, ii + 22).join('\n');
    r.timeIn = tw.match(/(?:from|a partir d[ae]s?|vanaf|dalle ore|à partir de|ab|desde)\s*(\d{1,2}[:h]\d{2})/i)?.[1]?.replace('h', ':') || timesIn(tw)[0];
    r.timeOut = tw.match(/(?:until|at[ée]|tot|fino alle ore|jusqu'à|bis|hasta)\s*(\d{1,2}[:h]\d{2})/i)?.[1]?.replace('h', ':');
  }
  if (!r.checkin) { // e-mail sem rótulos claros: as duas primeiras datas diferentes
    const ds = [...new Set(lines.flatMap(l => datesIn(l, ref)))];
    if (STAY_HINT.test(all) && ds.length >= 2 && ds[1] > ds[0]) { r.checkin = ds[0]; r.checkout = ds[1]; }
  }

  // ---------- trajetos ----------
  // A) blocos com "Partida/Departure" e "Chegada/Arrival"
  const DEP = /^(departure|partida|sa[íi]da|salida|origem|origin|d[ée]part|abflug|vertrek)\b[^:]*:\s*(.*)$/i;
  const ARR = /^(arrival|chegada|llegada|destino|destination|arriv[ée]e|ankunft|aankomst)\b[^:]*:\s*(.*)$/i;
  const legs: ParsedLeg[] = [];
  lines.forEach((l, i) => {
    const d = l.match(DEP); if (!d) return;
    const a = lines.slice(i + 1, i + 8).findIndex(x => ARR.test(x)); if (a < 0) return;
    const al = lines[i + 1 + a];
    const place = (s: string) => { const code = s.match(/\b([A-Z]{3})\s*\(/)?.[1] || s.match(/\(([A-Z]{3})\)/)?.[1]; const name = s.split(/[,(]/)[0].trim(); return { name, code }; };
    const pd = place(d[2]), pa = place(al.match(ARR)![2]);
    // horários: linhas com data e hora perto do bloco (ignora "Duração 10:45")
    const near = lines.slice(i, i + 12).filter(x => !/(dura[çc][ãa]o|duration|duraci[óo]n|dur[ée]e)/i.test(x) && !DEP.test(x) && !ARR.test(x));
    const stamps = near.map(x => ({ d: datesIn(x, ref)[0], t: timesIn(x)[0] })).filter(x => x.t);
    const dl = d[2] + ' ' + (lines[i + 1] || ''), alx = al.match(ARR)![2];
    const s1 = timesIn(dl)[0] ? { d: datesIn(dl, ref)[0], t: timesIn(dl)[0] } : stamps[0];
    const s2 = timesIn(alx)[0] ? { d: datesIn(alx, ref)[0], t: timesIn(alx)[0] } : stamps[s1 === stamps[0] ? 1 : 0];
    const win = lines.slice(Math.max(0, i - 4), i + 12).join('\n');
    const FN = /\b(?:flight|voo|vuelo|vol|volo|flug)\s+([A-Z0-9]{2}\s?\d{1,4})\b/i;
    const num = (lines.slice(i, i + 12).join('\n').match(FN) || lines.slice(Math.max(0, i - 4), i).join('\n').match(FN))?.[1]?.replace(/\s/g, '').toUpperCase();
    const fd = s1?.d || datesIn(win, ref)[0];
    legs.push({ mode: TRAIN_HINT.test(win) && !/airport|aeroporto|\bapt\b/i.test(win) ? 'Trem' : 'Avião', from: pd.name, fromCode: pd.code, to: pa.name, toCode: pa.code, date: fd, dep: s1?.t, arr: s2?.t, arrDate: s2?.d && fd && s2.d !== fd ? s2.d : undefined, number: num });
  });
  // B) um trecho só, no formato "data, hora, lugar, hora, lugar" (Omio, Trainline, companhias)
  if (!legs.length && !r.checkin) {
    const placeIdx = lines.map((l, i) => (PLACE_HINT.test(l) && l.length < 70 && !/(rua|street|via |address|endere)/i.test(l) ? i : -1)).filter(i => i >= 0);
    const timeIdx = lines.map((l, i) => (/^\s*([01]?\d|2[0-3]):[0-5]\d\s*$/.test(l) || /\b([01]?\d|2[0-3]):[0-5]\d\b/.test(l) && l.length < 30 ? i : -1)).filter(i => i >= 0);
    const date = lines.map(l => datesIn(l, ref)[0]).find(Boolean);
    const trainNo = all.match(/\btrain\s+(\d{3,5})\b/i)?.[1] || all.match(/\b(?:trem|treno|zug|trein)\s+n?[º°]?\s*(\d{3,5})\b/i)?.[1];
    const flightNo = lines.find(l => /^[A-Z][A-Z0-9]\s?\d{2,4}$/.test(l) && /[A-Z]{2}|[A-Z]\d/.test(l))?.replace(/\s/g, '') || all.match(/\b(?:flight|voo|vuelo|volo)\s+([A-Z0-9]{2}\s?\d{1,4})\b/i)?.[1]?.replace(/\s/g, '');
    const isTrain = TRAIN_HINT.test(all) && !/airport|aeroporto/i.test(all);
    if (date && (placeIdx.length >= 2 || (isTrain && timeIdx.length))) {
      const t1 = timeIdx[0] != null ? timesIn(lines[timeIdx[0]])[0] : undefined;
      const t2 = timeIdx[1] != null ? timesIn(lines[timeIdx[1]])[0] : undefined;
      const fromRaw = placeIdx[0] != null ? lines[placeIdx[0]] : undefined;
      const toRaw = placeIdx[1] != null ? lines[placeIdx[1]] : undefined;
      // trem tipo "AMSTERDAM ZUID -> BRUXELLES-MIDI"
      const arrow = all.match(/([A-ZÀ-Ü][A-ZÀ-Ü .\-]{2,})\s*(?:->|→|–>)\s*([A-ZÀ-Ü][A-ZÀ-Ü .\-]{2,})/);
      const clean = (s?: string) => s?.replace(/^(->|→)\s*/, '').replace(/\s+/g, ' ').trim();
      legs.push({
        mode: isTrain ? 'Trem' : AIRLINE_HINT.test(all) || flightNo ? 'Avião' : 'Outro',
        date, dep: isTrain ? (all.match(/\btrain\s+\d{3,5}\s+(\d{1,2}:\d{2})/i)?.[1] || t1) : t1, arr: isTrain ? undefined : t2,
        from: clean(arrow?.[1] && isTrain ? arrow[1] : fromRaw), to: clean(arrow?.[2] && isTrain ? arrow[2] : toRaw),
        number: isTrain ? trainNo : flightNo,
      });
    }
  }
  r.legs = legs;
  r.kind = r.checkin && r.checkout ? 'stay' : legs.length ? 'legs' : 'unknown';
  return r;
}

/** Texto de um PDF (carrega o leitor só quando precisa). */
export async function pdfText(file: Blob): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out: string[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, 4); p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    // cada pedaço de texto vira uma linha: é o formato que o leitor entende melhor
    for (const it of tc.items as { str: string }[]) { const v = it.str.trim(); if (v) out.push(v); }
  }
  return out.join('\n');
}
