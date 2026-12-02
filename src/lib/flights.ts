import { getDB } from './store';

/* Dados de voo pelo número (AeroDataBox, via RapidAPI; plano Basic gratuito com chave própria).
   Usado para preencher aeroportos e horários e, perto do dia, mostrar atraso, terminal e portão. */

export interface FlightInfo {
  number: string; company?: string;
  from?: string; fromCode?: string; fromTerminal?: string; fromGate?: string;
  to?: string; toCode?: string; toTerminal?: string; toGate?: string;
  dep?: string; arr?: string; arrDate?: string;
  depActual?: string; arrActual?: string; status?: string;
}

const hhmm = (s?: string) => s?.match(/\d{4}-\d{2}-\d{2}[ T](\d{2}:\d{2})/)?.[1];
const ymd = (s?: string) => s?.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
const STATUS: Record<string, string> = { Expected: 'Previsto', Scheduled: 'Programado', EnRoute: 'Em voo', CheckIn: 'Check-in aberto', Boarding: 'Embarcando', GateClosed: 'Portão fechado', Departed: 'Decolou', Delayed: 'Atrasado', Approaching: 'Aproximando', Arrived: 'Pousou', Canceled: 'Cancelado', Diverted: 'Desviado', CanceledUncertain: 'Talvez cancelado', Unknown: 'Sem informação' };

export async function lookupFlight(number: string, date: string): Promise<FlightInfo> {
  const key = getDB().settings.flightKey;
  if (!key) throw new Error('Falta a chave de dados de voos em Ajustes.');
  const n = number.replace(/\s+/g, '').toUpperCase();
  const r = await fetch(`https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(n)}/${date}?withAircraftImage=false&withLocation=false`, {
    headers: { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' },
  });
  if (r.status === 204 || r.status === 404) throw new Error('Não encontrei esse voo nessa data. Voos muito distantes ainda podem não estar no sistema; tente de novo mais perto.');
  if (r.status === 401 || r.status === 403) throw new Error('A chave de dados de voos foi recusada. Confira em Ajustes.');
  if (r.status === 429) throw new Error('Limite mensal de consultas atingido no plano gratuito.');
  if (!r.ok) throw new Error('Serviço de voos indisponível agora.');
  const list = await r.json();
  const f = Array.isArray(list) ? list[0] : list;
  if (!f) throw new Error('Não encontrei esse voo nessa data.');
  const d = f.departure || {}, a = f.arrival || {};
  return {
    number: f.number || n, company: f.airline?.name,
    from: d.airport?.municipalityName || d.airport?.name, fromCode: d.airport?.iata, fromTerminal: d.terminal, fromGate: d.gate,
    to: a.airport?.municipalityName || a.airport?.name, toCode: a.airport?.iata, toTerminal: a.terminal, toGate: a.gate,
    dep: hhmm(d.scheduledTime?.local), arr: hhmm(a.scheduledTime?.local), arrDate: ymd(a.scheduledTime?.local),
    depActual: hhmm(d.revisedTime?.local || d.runwayTime?.local), arrActual: hhmm(a.revisedTime?.local || a.predictedTime?.local),
    status: STATUS[f.status] || f.status,
  };
}
