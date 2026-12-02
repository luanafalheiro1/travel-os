import type { Category, CheckGroup, DB, Day, Item, Leg, Stay } from '../types';
import { uid } from '../lib/util';
import { london2027Days } from './london2027';

/* Reservas e trechos da Eurotrip 2027 (pasta "Eurotrip 2", conferida em 13/11/2026)
   e o plano decidido para 23 e 24/04: dormir perto de Heathrow e voar cedo para Amsterdã.
   Sem números de confirmação nem códigos: o repositório é público. */

type P = [name: string, lat: number, lng: number, cat: Category, opts?: { note?: string; time?: string; dur?: number; q?: string | null; cost?: string }];

function it([name, lat, lng, category, o = {}]: P): Item {
  return { id: uid(), name, category, note: o.note, time: o.time, duration: o.dur, cost: o.cost, approx: { lat, lng }, q: o.q === undefined ? name : o.q };
}

const APRIL: { date: string; city: string; title?: string; note?: string; items: P[] }[] = [
  {
    date: '2027-04-21', city: 'Rio', title: 'Embarque para a Europa',
    note: 'Na ida a passagem não inclui mala despachada: só mala de mão.',
    items: [
      ['Aeroporto do Galeão (GIG), Terminal 2', -22.8090, -43.2506, 'transporte', { time: '16:15', note: 'Chegar 3h antes. Voo Iberia IB0270 às 19:15 para Madri.', q: 'Aeroporto Internacional do Rio de Janeiro Galeão' }],
    ],
  },
  {
    date: '2027-04-22', city: 'Londres', title: 'Chegada a Londres',
    note: 'Pouso às 14:55 no T5. Noites de 22 e 23 no ibis Heathrow, para não carregar malas. O Elizabeth line leva ao centro em 30 a 45 min. Pôr do sol às 20:08.',
    items: [
      ['Heathrow Terminal 5', 51.4723, -0.4885, 'transporte', { time: '14:55', note: 'Voo IB0717 vindo de Madri. Imigração e saída: contem de 45 min a 1h30.', q: 'Heathrow Terminal 5' }],
      ['ibis London Heathrow Airport', 51.4813, -0.4378, 'transporte', { time: '16:00', note: 'Check-in a partir das 15h. Fica na Bath Road, a cerca de 15 min dos terminais.', q: 'ibis London Heathrow Airport, Bath Road' }],
    ],
  },
  { date: '2027-04-23', city: 'Londres', title: 'Dia livre em Londres', note: 'A decidir. Sugestão: Greenwich com barco pelo Tâmisa e fim de tarde em Canary Wharf. Voo cedo no dia seguinte.', items: [] },
  {
    date: '2027-04-24', city: 'Amsterdã', title: 'Voo cedo e primeiro dia em Amsterdã',
    note: 'Prioridades em Amsterdã: Casa de Anne Frank, Museu Van Gogh, Heineken Experience, cervejas, Red Light District e passeio de barco pelos canais. Check-in no hotel às 15h.',
    items: [
      ['Heathrow Terminal 4', 51.4594, -0.4467, 'transporte', { time: '04:30', note: 'KLM 06:30 → Amsterdã 08:50. Saída do hotel por volta das 04:00.', q: 'Heathrow Terminal 4' }],
      ['Aeroporto de Schiphol', 52.3105, 4.7683, 'transporte', { time: '08:50', note: 'Trem até Lelylaan e metrô 50 até Henk Sneevlietweg, cerca de 35 a 40 min.', q: 'Amsterdam Airport Schiphol' }],
      ['Best Western Amsterdam', 52.3489, 4.8424, 'transporte', { time: '10:15', note: 'Deixar as malas. Metrô 50 em Henk Sneevlietweg (9 min a pé) e bonde 2 em Westlandgracht (7 min).', q: 'Best Western Amsterdam, Voorburgstraat 250' }],
    ],
  },
  { date: '2027-04-25', city: 'Amsterdã', title: 'Keukenhof', note: 'Keukenhof logo na abertura (8h): metrô 50 até RAI e ônibus 852 da Europaplein. À tarde, Amsterdã.', items: [] },
  { date: '2027-04-26', city: 'Bruxelas', title: 'Trem cedo para Bruxelas', note: 'Eurocity Direct sai de Amsterdam Zuid (metrô 50, 2 paradas do hotel). Eurostar sai da Centraal.', items: [] },
  { date: '2027-04-27', city: 'Bruges', title: 'Bruges', note: 'Gante ainda em avaliação.', items: [] },
  { date: '2027-04-28', city: 'Milão', title: 'Voo para Milão', note: 'Saída do Bedford até 12h. Check-in no Ibis Milano Centro a partir das 14h.', items: [] },
  { date: '2027-04-29', city: 'Milão', title: 'Bate-volta', note: 'Os três bate-voltas, em ordem a definir: Lago di Como com Lugano, Veneza, e Bernina (plano A) ou Cinque Terre (plano B). 01/05 é feriado na Itália.', items: [] },
  { date: '2027-04-30', city: 'Milão', title: 'Bate-volta', items: [] },
  { date: '2027-05-01', city: 'Milão', title: 'Bate-volta', note: 'Feriado na Itália (Dia do Trabalho).', items: [] },
  { date: '2027-05-02', city: 'Milão', title: 'Último dia em Milão e voo para Londres', note: 'Voo para Londres por volta das 20h.', items: [] },
];

export function april2027Days(): Day[] {
  return APRIL.map(d => ({ date: d.date, city: d.city, title: d.title, note: d.note, items: d.items.map(it) }));
}

export function stays2027(): Stay[] {
  return [
    {
      id: uid(), city: 'Londres', name: 'ibis London Heathrow Airport', checkin: '2027-04-22', checkout: '2027-04-23', booked: false,
      q: 'ibis London Heathrow Airport, Bath Road',
      info: [['Situação', 'Incluir a noite de 22/04 na reserva (mesmo hotel da noite de 23)'], ['Check-in / saída', 'A partir das 15h / até 12h']],
    },
    {
      id: uid(), city: 'Londres', name: 'ibis London Heathrow Airport', checkin: '2027-04-23', checkout: '2027-04-24', booked: true,
      q: 'ibis London Heathrow Airport, Bath Road',
      info: [['Valor', '£ 69'], ['Cancelamento grátis', 'Até 21/04/2027, 23:59'], ['Check-in / saída', 'A partir das 15h / até 12h']],
    },
    {
      id: uid(), city: 'Amsterdã', name: 'Best Western Amsterdam', checkin: '2027-04-24', checkout: '2027-04-26', booked: true,
      q: 'Best Western Amsterdam, Voorburgstraat 250',
      info: [
        ['Valor', '€ 431,39 (quarto Comfort, casal)'], ['Cancelamento grátis', 'Até 23/04/2027, 18h'],
        ['Endereço', 'Voorburgstraat 250, Slotervaart'], ['Check-in / saída', 'A partir das 15h / até 11h'],
      ],
    },
    {
      id: uid(), city: 'Bruxelas', name: 'Bedford Hotel Brussels', checkin: '2027-04-26', checkout: '2027-04-28', booked: true,
      q: 'Bedford Hotel Brussels, Rue du Midi 135',
      info: [
        ['Valor', '€ 285,09, pago no hotel'], ['Caução', '€ 150 no cartão de crédito, devolvida na saída'],
        ['Cancelamento grátis', 'Até 24/04/2027, 23:59'], ['Check-in / saída', 'A partir das 15h / até 12h'], ['Endereço', 'Rue du Midi 135'],
      ],
    },
    {
      id: uid(), city: 'Milão', name: 'Ibis Milano Centro', checkin: '2027-04-28', checkout: '2027-05-02', booked: true,
      q: 'Ibis Milano Centro, Via Finocchiaro Aprile 2',
      info: [
        ['Valor', '€ 596 com taxa de turismo, pago no hotel'], ['Cancelamento grátis', 'Até 27/04/2027, 23:59'],
        ['Check-in / saída', 'A partir das 14h / até 12h'], ['Endereço', 'Via Finocchiaro Aprile 2, ao lado da Milano Centrale'],
      ],
    },
    {
      id: uid(), city: 'Londres', name: 'Studios2Let North Gower', checkin: '2027-05-02', checkout: '2027-05-08', booked: true,
      q: 'Studios2Let North Gower, 192 North Gower Street',
      info: [
        ['Valor', '£ 672,30, pago no hotel'], ['Cancelamento grátis', 'Até 30/04/2027, 23:59'],
        ['Check-in', 'Das 14h às 18h30. Depois disso, combinar a entrega da chave antes'], ['Saída', 'Das 07:30 às 11h'],
        ['Atenção', 'Prédio sem elevador'], ['Endereço', '192 North Gower St, Camden'],
      ],
    },
    {
      id: uid(), city: 'Londres', name: 'ibis London Heathrow Airport', checkin: '2027-05-08', checkout: '2027-05-09', booked: true,
      q: 'ibis London Heathrow Airport, Bath Road',
      info: [['Valor', '£ 71,10, pago no hotel'], ['Check-in / saída', 'A partir das 15h / até 12h'], ['Por quê', 'Voo de volta às 07:55 no T5']],
    },
  ];
}

export function legs2027(milanToLondon: Leg[]): Leg[] {
  return [
    { id: uid(), date: '2027-04-21', from: 'Rio (GIG)', to: 'Madri', mode: 'Avião', dep: '19:15', arr: '09:55', arrDate: '2027-04-22', booked: true, note: 'Iberia IB0270. Sem mala despachada na ida.' },
    { id: uid(), date: '2027-04-22', from: 'Madri', to: 'Londres Heathrow (T5)', mode: 'Avião', dep: '13:25', arr: '14:55', booked: true, note: 'Iberia IB0717.' },
    { id: uid(), date: '2027-04-24', from: 'Londres Heathrow (T4)', to: 'Amsterdã Schiphol', mode: 'Avião', dep: '06:30', arr: '08:50', booked: true, note: 'KLM.' },
    { id: uid(), date: '2027-04-26', from: 'Amsterdã', to: 'Bruxelas', mode: 'Trem', booked: false, note: 'A comprar. Cedo. Eurocity Direct (de Amsterdam Zuid, a partir de € 25) ou Eurostar (da Centraal).' },
    { id: uid(), date: '2027-04-28', from: 'Bruxelas', to: 'Milão', mode: 'Avião', booked: false, note: 'A comprar, com mala de mão.' },
    ...milanToLondon,
    { id: uid(), date: '2027-05-09', from: 'Londres Heathrow (T5)', to: 'Madri', mode: 'Avião', dep: '07:55', arr: '11:20', booked: true, note: 'Iberia IB3643. Uma mala despachada por pessoa na volta.' },
    { id: uid(), date: '2027-05-09', from: 'Madri', to: 'Rio (GIG)', mode: 'Avião', dep: '12:15', arr: '17:35', booked: true, note: 'Iberia IB0269.' },
  ];
}

const CHECK_TITLE = 'Hospedagem de 23 e 24/04 (até 22/04)';
const CHECK_V3 = 'Falta resolver (dez/2026)';
export function checklist2027(): CheckGroup {
  const items: string[] = [
    'ibis Heathrow: incluir a noite de 22/04',
    'Comprar o trem Amsterdã → Bruxelas de 26/04 (cedo)',
    'Comprar o voo Bruxelas → Milão de 28/04, com mala de mão',
    'Comprar o voo Milão → Londres de 02/05, por volta das 20h',
    'Decidir: Edimburgo 2 noites, ou Oxford + Edimburgo 1 noite',
    'Trens para Edimburgo (King\'s Cross) e hotel lá',
    'Trem para Manchester (Euston)',
    'Ingressos: Anne Frank (venda às terças, 6 semanas antes), Van Gogh, Heineken, Keukenhof + ônibus 852',
    'Peça no West End',
    'Avisar o Studios2Let do horário de chegada em 02/05',
    'ETA do Reino Unido para os dois (gov.uk)',
  ];
  return { id: uid(), title: CHECK_V3, items: items.map(text => ({ id: uid(), text, done: false })) };
}

export const PLAN_NOTE = 'Chegada a Londres em 22/04 (ibis Heathrow nas noites de 22 e 23). Amsterdã 24 a 26/04, Bélgica 26 a 28/04, Milão 28/04 a 02/05, Londres 02 a 09/05 com Manchester e Edimburgo de trem (Oxford a decidir).';

export const MILAN_LONDON: () => Leg[] = () => [
  { id: uid(), date: '2027-05-02', from: 'Milão', to: 'Londres', mode: 'Avião', dep: '20:00', note: 'A comprar. Por volta das 20h.', booked: false },
];

/** Versão 3 (dez/2026): ida em 21/04, chegada em 22/04, Amsterdã em 2 dias, Itália definida. */
function patchV3(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('2027-v3')) return db;
  const fresh = april2027Days();
  const trips = db.trips.map(t => {
    if (t.id !== 'eurotrip-2027') return t;
    const old = t.days.filter(d => d.date >= '2027-05-03');
    const days = [...fresh, ...old].map(d => (d.date >= '2027-05-04' && d.date <= '2027-05-07')
      ? { ...d, note: [d.note, 'Atenção: Manchester está garantido; Edimburgo (2 noites) ou Oxford + Edimburgo (1 noite) ainda a decidir. Este dia pode mudar.'].filter(Boolean).join(' ') }
      : d);
    const otherLegs = t.legs.filter(l => l.date >= '2027-05-03' && l.date <= '2027-05-08');
    const userStays = t.stays.filter(s => s.checkin >= '2027-04-26');
    return {
      ...t,
      start: '2027-04-21',
      cities: ['Londres', 'Amsterdã', 'Bruxelas', 'Bruges', 'Milão', 'Lago di Como', 'Lugano', 'Veneza', 'St. Moritz', 'Manchester', 'Edimburgo'],
      days,
      legs: legs2027([...MILAN_LONDON(), ...otherLegs]),
      stays: [...stays2027().filter(s => s.checkin < '2027-04-26'), ...userStays],
      checklist: [checklist2027(), ...t.checklist.filter(g => g.title !== CHECK_TITLE && g.title !== CHECK_V3)],
      planNote: PLAN_NOTE,
    };
  });
  return { ...db, trips, patches: [...done, '2027-v3'] };
}

/** Leva as novidades para quem já abriu o app (os dados ficam salvos no aparelho). */
export function patch2027(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('2027-reservas')) return db;
  if (done.includes('2027-v3')) return { ...db, patches: [...done, '2027-reservas'] };
  const trips = db.trips.map(t => {
    if (t.id !== 'eurotrip-2027') return t;
    const fresh = april2027Days();
    const london = london2027Days();
    const moved: Item[] = [];
    const days = t.days.map(d => {
      const f = fresh.find(x => x.date === d.date);
      if (f && d.items.length === 0) return f;
      // 09/05: o voo é às 07:55, a manhã livre não existe mais
      if (d.date === '2027-05-09' && d.items.some(i => i.name === 'Columbia Road Flower Market')) {
        moved.push(...d.items.filter(i => i.category !== 'transporte'));
        return london.find(x => x.date === d.date) || d;
      }
      if (d.date === '2027-05-08') {
        const n = london.find(x => x.date === d.date);
        if (n && d.note && !d.note.includes('ibis')) return { ...d, note: n.note };
      }
      return d;
    });
    const milan = t.legs.filter(l => l.date >= '2027-05-02' && l.date <= '2027-05-08');
    const userStays = t.stays.filter(s => !stays2027().some(n => n.name === s.name && n.checkin === s.checkin));
    return {
      ...t,
      days,
      legs: legs2027(milan),
      stays: [...stays2027(), ...userStays],
      checklist: t.checklist.some(g => g.title === CHECK_TITLE) ? t.checklist : [checklist2027(), ...t.checklist],
      planNote: PLAN_NOTE,
      ideas: [...(t.ideas || []), ...moved.map(i => i.name === 'Columbia Road Flower Market'
        ? { ...i, time: undefined, note: 'Feira de flores, só aos domingos. O único domingo em Londres é 02/05, dia da chegada.' }
        : { ...i, time: undefined })],
    };
  });
  return { ...db, trips, patches: [...done, '2027-reservas'] };
}

/** v4: repõe hospedagens reservadas que faltarem (só acrescenta, nunca remove). */
function patchV4(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('2027-v4-stays')) return db;
  const trips = db.trips.map(t => {
    if (t.id !== 'eurotrip-2027') return t;
    const missing = stays2027().filter(n => !t.stays.some(s => s.name === n.name && s.checkin === n.checkin));
    if (!missing.length) return t;
    return { ...t, stays: [...t.stays, ...missing].sort((a, b) => a.checkin.localeCompare(b.checkin)) };
  });
  return { ...db, trips, patches: [...done, '2027-v4-stays'] };
}

export function patchAll(db: DB): DB { return patchV4(patchV3(patch2027(db))); }
