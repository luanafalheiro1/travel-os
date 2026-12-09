import { dedupeSheet } from '../lib/sheetMerge';
import { patchEats } from './eats2027';
import type { Category, CheckGroup, DB, Day, Expense, Finance, Item, Leg, Purchase, Stay, Trip } from '../types';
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
      ['Heathrow Terminal 4', 51.4594, -0.4467, 'transporte', { time: '04:30', note: 'KLM KL1000 06:30 → Amsterdã 08:50 (tarifa Light: conferir bagagem). Saída do hotel por volta das 04:00.', q: 'Heathrow Terminal 4' }],
      ['Aeroporto de Schiphol', 52.3105, 4.7683, 'transporte', { time: '08:50', note: 'Trem até Lelylaan e metrô 50 até Henk Sneevlietweg, cerca de 35 a 40 min.', q: 'Amsterdam Airport Schiphol' }],
      ['Best Western Amsterdam', 52.3489, 4.8424, 'transporte', { time: '10:15', note: 'Deixar as malas. Metrô 50 em Henk Sneevlietweg (9 min a pé) e bonde 2 em Westlandgracht (7 min).', q: 'Best Western Amsterdam, Voorburgstraat 250' }],
    ],
  },
  { date: '2027-04-25', city: 'Amsterdã', title: 'Keukenhof', note: 'Keukenhof logo na abertura (8h): metrô 50 até RAI e ônibus 852 da Europaplein. À tarde, Amsterdã.', items: [] },
  {
    date: '2027-04-26', city: 'Bruxelas', title: 'Trem cedo para Bruxelas',
    note: 'Trem comprado: nº 9516 às 07:04, saindo de Amsterdam ZUID (não é a Centraal). Metrô 50 do hotel até Zuid. Bilhete vale só nesse trem. Check-in no Bedford a partir das 15h.',
    items: [
      ['Amsterdam Zuid (estação)', 52.3389, 4.8730, 'transporte', { time: '07:04', note: 'Trem 9516 para Bruxelles-Midi. € 30 por pessoa (tarifa Saver: troca grátis e reembolso com taxa de € 5 até a véspera).', q: 'Amsterdam Zuid station' }],
      ['Bruxelles-Midi / Brussel-Zuid', 50.8357, 4.3363, 'transporte', { note: 'Chegada. O Bedford fica a uma caminhada curta da estação.', q: 'Brussels-South railway station' }],
      ['Bedford Hotel Brussels', 50.8440, 4.3470, 'transporte', { note: 'Deixar as malas. Check-in a partir das 15h.', q: 'Bedford Hotel Brussels, Rue du Midi 135' }],
    ],
  },
  { date: '2027-04-27', city: 'Bruges', title: 'Bruges', note: 'Gante ainda em avaliação.', items: [] },
  {
    date: '2027-04-28', city: 'Milão', title: 'Voo para Milão',
    note: 'Voo ITA AZ7645 às 10:50 do aeroporto de Bruxelas (Zaventem) para Milão Linate, chegada 12:20. Tarifa Economy Light: conferir o que inclui de bagagem. Trem de Bruxelles-Midi ao aeroporto. Hotel Bolzano a partir das 14h.',
    items: [
      ['Aeroporto de Bruxelas (Zaventem)', 50.9010, 4.4844, 'transporte', { time: '10:50', note: 'AZ7645 → Milão Linate 12:20. Chegar 2h antes.', q: 'Brussels Airport' }],
      ['Aeroporto de Milão Linate', 45.4521, 9.2767, 'transporte', { time: '12:20', note: 'Metrô M4 (linha azul) sai do próprio aeroporto para o centro.', q: 'Milan Linate Airport' }],
      ['Hotel Bolzano', 45.4797, 9.2072, 'transporte', { note: 'Via Boscovich 21, perto da Estação Central. Check-in a partir das 14h, saída até 11h.', q: 'Hotel Bolzano, Via Boscovich 21, Milano' }],
    ],
  },
  {
    date: '2027-04-29', city: 'Lago di Como', title: 'Bate-volta: Lago di Como (Varenna e Bellagio)',
    note: 'Trem regional Trenord da Milano Centrale até Varenna-Esino (linha para Tirano, cerca de 1h). Entre Varenna e Bellagio, barco (cerca de 15 min). Volta pelo mesmo caminho, ou barco até Como e trem para Milão. Ordem dos bate-voltas pode ser trocada arrastando os itens entre os dias.',
    items: [
      ['Milano Centrale', 45.4861, 9.2046, 'transporte', { note: 'Trem para Varenna-Esino (Trenord). Bilhete regional: validar antes de embarcar.', q: 'Milano Centrale' }],
      ['Varenna', 46.0106, 9.2840, 'passeio', { note: 'Vila colorida na margem leste. Passeggiata degli Innamorati, à beira do lago.', q: 'Varenna, Lake Como' }],
      ['Villa Monastero', 46.0083, 9.2858, 'atracao', { note: 'Jardins à beira do lago, em Varenna.', q: 'Villa Monastero, Varenna' }],
      ['Barco Varenna → Bellagio', 46.0098, 9.2850, 'transporte', { note: 'Ferry da Navigazione Laghi, cerca de 15 min.', q: 'Varenna ferry terminal' }],
      ['Bellagio', 45.9855, 9.2610, 'passeio', { note: 'Ruelas em escada, lojinhas e a ponta da península (Punta Spartivento).', q: 'Bellagio, Lake Como' }],
      ['Villa Melzi', 45.9774, 9.2606, 'atracao', { note: 'Jardins junto ao lago, a uma caminhada do centro de Bellagio.', q: 'Villa Melzi, Bellagio' }],
    ],
  },
  {
    date: '2027-04-30', city: 'Veneza', title: 'Bate-volta: Veneza',
    note: 'Trem de alta velocidade (Frecciarossa ou Italo) da Milano Centrale até Venezia Santa Lucia, cerca de 2h30. Comprar com antecedência: o preço sobe perto da data.',
    items: [
      ['Milano Centrale', 45.4861, 9.2046, 'transporte', { note: 'Trem para Venezia Santa Lucia.', q: 'Milano Centrale' }],
      ['Venezia Santa Lucia', 45.4410, 12.3208, 'transporte', { note: 'Saindo da estação, o Grande Canal já está na frente.', q: 'Venezia Santa Lucia' }],
      ['Vaporetto linha 1 pelo Grande Canal', 45.4405, 12.3215, 'passeio', { note: 'O vaporetto mais lento, bom para ver o canal inteiro até San Marco.', q: 'Ferrovia vaporetto stop, Venice' }],
      ['Ponte di Rialto', 45.4380, 12.3360, 'atracao', { q: 'Ponte di Rialto' }],
      ['Piazza San Marco', 45.4340, 12.3388, 'atracao', { q: 'Piazza San Marco' }],
      ['Basilica di San Marco', 45.4345, 12.3397, 'atracao', { note: 'Fila grande: reserva de horário pelo site oficial.', q: 'Basilica di San Marco' }],
      ['Ponte dei Sospiri', 45.4341, 12.3409, 'foto', { q: 'Ponte dei Sospiri' }],
    ],
  },
  {
    date: '2027-05-01', city: 'St. Moritz', title: 'Bate-volta: Bernina e St. Moritz',
    note: 'Feriado na Itália (Dia do Trabalho), por isso Veneza ficou fora deste dia. Dia longo: trem Trenord Milão → Tirano (cerca de 2h30), Bernina Express Tirano → St. Moritz (cerca de 2h20) e volta. O Bernina Express exige reserva de assento; o trem regional da RhB faz o mesmo trajeto sem reserva. Levar passaporte (Suíça).',
    items: [
      ['Milano Centrale', 45.4861, 9.2046, 'transporte', { note: 'Trem Trenord para Tirano. Conferir horário de feriado.', q: 'Milano Centrale' }],
      ['Tirano', 46.2160, 10.1680, 'transporte', { note: 'Troca para o trem vermelho da RhB (Bernina Express).', q: 'Tirano station' }],
      ['Viaduto helicoidal de Brusio', 46.2580, 10.1240, 'foto', { note: 'O trem faz um círculo completo sobre ele.', q: 'Brusio spiral viaduct' }],
      ['Alp Grüm', 46.3740, 10.0310, 'foto', { note: 'Vista do glaciar Palü.', q: 'Alp Grüm' }],
      ['Lago Bianco (Ospizio Bernina)', 46.4100, 10.0200, 'foto', { note: 'Ponto mais alto da linha, cerca de 2.250 m.', q: 'Ospizio Bernina' }],
      ['St. Moritz', 46.4980, 9.8380, 'passeio', { note: 'Volta pelo lago e centro. Depois, trem de volta para Tirano e Milão.', q: 'St. Moritz' }],
    ],
  },
  {
    date: '2027-05-02', city: 'Milão', title: 'Último dia em Milão e voo para Londres',
    note: 'Saída do Hotel Bolzano até 11h (deixar as malas). Voo ITA AZ224 às 20:10 de Linate para London City, chegada 21:05. Do London City, DLR e metrô até o Studios2Let (Camden).',
    items: [
      ['Aeroporto de Milão Linate', 45.4521, 9.2767, 'transporte', { time: '20:10', note: 'AZ224 → London City 21:05. Chegar 2h antes.', q: 'Milan Linate Airport' }],
      ['London City Airport', 51.5048, 0.0495, 'transporte', { time: '21:05', note: 'Avisar o Studios2Let que a chegada será depois das 22h.', q: 'London City Airport' }],
    ],
  },
];

export function april2027Days(): Day[] {
  return APRIL.map(d => ({ date: d.date, city: d.city, title: d.title, note: d.note, items: d.items.map(it) }));
}

export function stays2027(): Stay[] {
  return [
    {
      id: uid(), city: 'Londres', name: 'ibis London Heathrow Airport', checkin: '2027-04-22', checkout: '2027-04-24', booked: true,
      q: 'ibis London Heathrow Airport, Bath Road',
      info: [['Valor', '£ 135 pelas 2 noites, pago no hotel'], ['Check-in / saída', 'A partir das 15h / até 12h'], ['Endereço', '112 Bath Road, Hayes']],
    },
    {
      id: uid(), city: 'Amsterdã', name: 'Best Western Amsterdam', checkin: '2027-04-24', checkout: '2027-04-26', booked: true,
      q: 'Best Western Amsterdam, Voorburgstraat 250',
      info: [
        ['Valor', '€ 390,79 (quarto Duplo Comfort), pago no hotel'], ['Cancelamento grátis', 'Até 23/04/2027, 18h'],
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
      id: uid(), city: 'Milão', name: 'Hotel Bolzano', checkin: '2027-04-28', checkout: '2027-05-02', booked: true,
      q: 'Hotel Bolzano, Via Boscovich 21, Milano',
      info: [
        ['Valor', '€ 541,68 (quarto Duplo Pequeno, cama de casal), pago no hotel'], ['Cancelamento grátis', 'Até 25/04/2027, 23:59'],
        ['Check-in / saída', 'A partir das 14h / até 11h'], ['Endereço', 'Via Boscovich 21, perto da Estação Central'],
      ],
    },
    {
      id: uid(), city: 'Londres', name: 'Studios2Let North Gower', checkin: '2027-05-02', checkout: '2027-05-08', booked: true,
      q: 'Studios2Let North Gower, 192 North Gower Street',
      info: [
        ['Valor', '£ 672,30, pago no hotel'], ['Cancelamento grátis', 'Até 30/04/2027, 23:59'],
        ['Check-in', 'Das 14h às 18h30. Chegada de 02/05 será depois das 22h: combinar a entrega da chave antes'], ['Saída', 'Das 07:30 às 11h'],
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
    { id: uid(), date: '2027-04-24', from: 'Londres Heathrow (T4)', to: 'Amsterdã Schiphol', mode: 'Avião', dep: '06:30', arr: '08:50', booked: true, note: 'KLM KL1000. Tarifa Light: conferir bagagem.' },
    { id: uid(), date: '2027-04-26', from: 'Amsterdam Zuid', to: 'Bruxelles-Midi', mode: 'Trem', dep: '07:04', booked: true, note: 'Trem 9516 (NS International). € 30 por pessoa. Vale só nesse trem.' },
    { id: uid(), date: '2027-04-28', from: 'Bruxelas (Zaventem)', to: 'Milão Linate', mode: 'Avião', dep: '10:50', arr: '12:20', booked: true, note: 'ITA AZ7645. Tarifa Economy Light: conferir bagagem.' },
    ...milanToLondon,
    { id: uid(), date: '2027-05-09', from: 'Londres Heathrow (T5)', to: 'Madri', mode: 'Avião', dep: '07:55', arr: '11:20', booked: true, note: 'Iberia IB3643. Uma mala despachada por pessoa na volta.' },
    { id: uid(), date: '2027-05-09', from: 'Madri', to: 'Rio (GIG)', mode: 'Avião', dep: '12:15', arr: '17:35', booked: true, note: 'Iberia IB0269.' },
  ];
}

const CHECK_TITLE = 'Hospedagem de 23 e 24/04 (até 22/04)';
const CHECK_V3 = 'Falta resolver (dez/2026)';
export function checklist2027(): CheckGroup {
  const items: string[] = [
    'Conferir a bagagem incluída nas tarifas Light (KLM e ITA)',
    'Trens dos bate-voltas na Itália: Varenna, Veneza, Tirano e reserva do Bernina Express',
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

export const PLAN_NOTE = 'Chegada a Londres em 22/04 (ibis Heathrow nas noites de 22 e 23). Amsterdã 24 a 26/04, Bélgica 26 a 28/04, Milão 28/04 a 02/05 (Hotel Bolzano) com bate-voltas ao Lago di Como, Veneza e Bernina, Londres 02 a 09/05 com Manchester e Edimburgo de trem (Oxford a decidir).';

export const MILAN_LONDON: () => Leg[] = () => [
  { id: uid(), date: '2027-05-02', from: 'Milão Linate', to: 'London City', mode: 'Avião', dep: '20:10', arr: '21:05', note: 'ITA AZ224. Tarifa Economy Light: conferir bagagem.', booked: true },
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
      cities: ['Londres', 'Amsterdã', 'Bruxelas', 'Bruges', 'Milão', 'Lago di Como', 'Veneza', 'St. Moritz', 'Manchester', 'Edimburgo'],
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

/** v5 (02/12/2026): pasta nova de reservas (Hotel Bolzano, trem e voos comprados) e bate-voltas na Itália. */
const BOUGHT_V5 = ['ibis Heathrow: incluir a noite de 22/04', 'Comprar o trem Amsterdã → Bruxelas de 26/04 (cedo)', 'Comprar o voo Bruxelas → Milão de 28/04, com mala de mão', 'Comprar o voo Milão → Londres de 02/05, por volta das 20h'];
function patchV5(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('2027-v5')) return db;
  const fresh = april2027Days();
  const freshStays = stays2027();
  const freshLegs = legs2027(MILAN_LONDON());
  const trips = db.trips.map(t => {
    if (t.id !== 'eurotrip-2027') return t;
    const days = t.days.map(d => {
      const f = fresh.find(x => x.date === d.date);
      if (!f) return d;
      if (d.date === '2027-04-24') return { ...d, items: d.items.map(i => i.name === 'Heathrow Terminal 4' ? { ...i, note: f.items[0].note } : i) };
      if (d.date >= '2027-04-26' && d.date <= '2027-05-02' && d.date !== '2027-04-27') {
        return d.items.length ? { ...d, city: f.city, title: f.title, note: f.note } : f;
      }
      return d;
    });
    const oldStay = (s: { name: string; checkin: string }) => (s.name === 'ibis London Heathrow Airport' && s.checkin < '2027-04-24') || ['Best Western Amsterdam', 'Ibis Milano Centro', 'Hotel Bolzano'].includes(s.name);
    const stays = [...t.stays.filter(s => !oldStay(s)), ...freshStays.filter(oldStay)].sort((a, b) => a.checkin.localeCompare(b.checkin));
    const swap = (l: Leg) => ['2027-04-24', '2027-04-26', '2027-04-28'].includes(l.date) || (l.date === '2027-05-02' && l.from.startsWith('Milão'));
    const legs = [...t.legs.filter(l => !swap(l)), ...freshLegs.filter(swap)].sort((a, b) => (a.date + (a.dep || '')).localeCompare(b.date + (b.dep || '')));
    const checklist = t.checklist.map(g => g.title !== CHECK_V3 ? g : {
      ...g,
      items: [
        ...g.items.filter(i => !BOUGHT_V5.includes(i.text)),
        ...['Conferir a bagagem incluída nas tarifas Light (KLM e ITA)', 'Trens dos bate-voltas na Itália: Varenna, Veneza, Tirano e reserva do Bernina Express']
          .filter(x => !g.items.some(i => i.text === x)).map(text => ({ id: uid(), text, done: false })),
      ],
    });
    return { ...t, days, stays, legs, checklist, planNote: PLAN_NOTE, cities: t.cities.filter(c => c !== 'Lugano'), purchases: t.purchases || purchases2027() };
  });
  return { ...db, trips, patches: [...done, '2027-v5'] };
}

/** v6: financeiro das duas Eurotrips, a partir das planilhas "Financeiro PeLu" (dez/2026). Só entra se a viagem ainda não tiver financeiro. */
function patchV6(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('fin-v1')) return db;
  const trips = db.trips.map(t => t.finance ? t : t.id === 'eurotrip-2026' ? { ...t, finance: finance2026() } : t.id === 'eurotrip-2027' ? { ...t, finance: finance2027() } : t);
  return { ...db, trips, patches: [...done, 'fin-v1'] };
}

/** v7: todas as compras de euro da Eurotrip 2026 (planilha, linhas 23 a 37) e o gasto do dia a dia que fecha com o total da planilha. */
const FX2026: [string, number, number][] = [
  ['2025-11-09', 1500, 232.70], ['2026-01-27', 10000, 1533.98], ['2026-02-03', 2000, 310.37], ['2026-02-11', 1500, 233.57],
  ['2026-02-19', 1650, 257.41], ['2026-02-20', 1591.86, 250], ['2026-02-20', 1587.64, 250], ['2026-02-23', 948.45, 150],
  ['2026-03-06', 1876.40, 298.15], ['2026-03-11', 730.17, 117.05], ['2026-03-11', 197.87, 31.79], ['2026-04-07', 700, 112.85],
  ['2026-04-07', 703.25, 113.51], ['', 2000, 330.15], ['', 1000, 163.37],
];
export const DAILY_2026 = 'Dia a dia na viagem (comida, compras, transporte local)';
function patchV7(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('fin-v2-2026')) return db;
  const trips = db.trips.map(t => {
    if (t.id !== 'eurotrip-2026' || !t.finance) return t;
    const fin = t.finance;
    const onlySeed = fin.fx.length <= 1 && (!fin.fx[0] || fin.fx[0].date === '2025-11-09');
    const fx = onlySeed ? FX2026.map(([date, brl, amount]) => ({ id: uid(), date, brl, amount, currency: 'EUR' as const })) : fin.fx;
    const bought = fx.filter(x => x.currency === 'EUR').reduce((s, x) => s + x.amount, 0);
    const used = fin.expenses.filter(x => x.currency === 'EUR' && !x.brl && x.name !== DAILY_2026).reduce((s, x) => s + x.value, 0);
    const rest = Math.round((bought - used) * 100) / 100;
    const expenses = fin.expenses.some(x => x.name === DAILY_2026) || rest <= 0 ? fin.expenses
      : [...fin.expenses, { id: uid(), cat: 'outros' as const, name: DAILY_2026, value: rest, currency: 'EUR' as const, status: 'pago' as const, note: 'Euros comprados que não estão em outro gasto. Dá para dividir em comida, compras etc.' }];
    return { ...t, finance: { ...fin, fx, expenses } };
  });
  return { ...db, trips, patches: [...done, 'fin-v2-2026'] };
}

/** v8: cidade de cada passeio, para o Financeiro dividir os passeios por lugar. Não muda o que já tiver cidade. */
const CITY_OF: Record<string, string> = {
  'Casa de Anne Frank': 'Amsterdã', 'Museu Van Gogh': 'Amsterdã', 'Heineken Experience': 'Amsterdã', 'Passeio de barco pelos canais': 'Amsterdã',
  'Belgian Beer World': 'Bruxelas', 'Museu do Chocolate (Bruxelas)': 'Bruxelas', 'Old Trafford': 'Manchester',
  'Santiago Bernabéu': 'Madri', 'Warner Bros. Studio (Harry Potter)': 'Londres', 'Rio Sena': 'Paris', 'Ópera Garnier': 'Paris', 'Louvre': 'Paris',
  'Passeio em Capri': 'Capri', 'Coliseu': 'Roma', 'Vaticano': 'Roma', 'Aula de culinária em Florença': 'Florença',
};
function patchV8(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('fin-v3-cidades')) return db;
  const trips = db.trips.map(t => !t.finance ? t : { ...t, finance: { ...t.finance, expenses: t.finance.expenses.map(x => x.city || !CITY_OF[x.name] ? x : { ...x, city: CITY_OF[x.name] }) } });
  return { ...db, trips, patches: [...done, 'fin-v3-cidades'] };
}

/** v9: nome do espaço passou a ser "Pelu Mundo" (pedido da Luana em 02/12/2026). Só troca se ainda estiver com o nome antigo. */
function patchV9(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('nome-pelu-mundo')) return db;
  const old = !db.settings.spaceName || db.settings.spaceName === 'PeLu pelo Mundo';
  return { ...db, settings: old ? { ...db.settings, spaceName: 'Pelu Mundo' } : db.settings, patches: [...done, 'nome-pelu-mundo'] };
}

export function patchAll(db: DB): DB {
  // as cargas de dados abaixo são só das Eurotrips; um espaço de outro casal nunca recebe nada disso
  if (!db.trips.some(t => t.id === 'eurotrip-2026' || t.id === 'eurotrip-2027')) return fixSheetDupes(db);
  // espaço de vocês: garante os nomes que antes vinham dos dados iniciais
  if (!db.settings.people?.length || !db.settings.spaceName) db = { ...db, settings: { ...db.settings, people: db.settings.people?.length ? db.settings.people : ['Luana', 'Pedro'], spaceName: db.settings.spaceName || 'Pelu Mundo' } };
  return fixSheetDupes(patchEats(patchV9(patchV8(patchV7(patchV6(patchV5(patchV4(patchV3(patch2027(db)))))))))); }

/** Sempre ao abrir: junta itens da planilha que duplicaram gastos do app. */
function fixSheetDupes(db: DB): DB { return { ...db, trips: db.trips.map(dedupeSheet).map(dedupePurchases) }; }

/** Sempre ao abrir: o mesmo passeio/trem criado duas vezes (dois aparelhos rodaram a mesma carga) vira um só,
    juntando preços e comentários e mantendo o que já estiver como comprado. */
function dedupePurchases(t: Trip): Trip {
  const ps = t.purchases || []; if (ps.length < 2) return t;
  const key = (p: Purchase) => [p.kind, p.name.trim().toLowerCase(), (p.city || '').toLowerCase()].join('|');
  const out: Purchase[] = []; const at = new Map<string, number>(); let changed = false;
  for (const p of ps) {
    const k = key(p); const i = at.get(k);
    if (i == null) { at.set(k, out.length); out.push(p); continue; }
    changed = true;
    const a = out[i];
    const best = (a.status === 'comprado') !== (p.status === 'comprado') ? (a.status === 'comprado' ? a : p)
      : ((p.prices?.length || 0) + (p.comments?.length || 0) + (p.note ? 1 : 0) > (a.prices?.length || 0) + (a.comments?.length || 0) + (a.note ? 1 : 0) ? p : a);
    const other = best === a ? p : a;
    const uniq = <T extends { id: string }>(xs: T[]) => xs.filter((x, j) => xs.findIndex(y => y.id === x.id) === j);
    out[i] = { ...other, ...best,
      url: best.url || other.url, date: best.date || other.date, note: best.note || other.note,
      prices: uniq([...(best.prices || []), ...(other.prices || [])]).sort((x, y) => x.date.localeCompare(y.date)),
      comments: (best.comments || other.comments) ? uniq([...(best.comments || []), ...(other.comments || [])]).sort((x, y) => x.ts - y.ts) : undefined };
  }
  return changed ? { ...t, purchases: out } : t;
}

type X = [cat: Expense['cat'], name: string, value: number, currency: Expense['currency'], date?: string, note?: string];
const ex = (status: Expense['status']) => ([cat, name, value, currency, date, note]: X): Expense => ({ id: uid(), cat, name, value, currency, date, note, status });

export function finance2026(): Finance {
  const rows: X[] = [
    ['hospedagem', 'Madri', 1077.37, 'BRL'], ['hospedagem', 'Londres', 2650.65, 'BRL'], ['hospedagem', 'Paris', 1737.91, 'BRL'],
    ['hospedagem', 'Sorrento', 2157.00, 'BRL'], ['hospedagem', 'Roma', 1671.91, 'BRL'],
    ['passagem', 'Rio → Madri', 5985.86, 'BRL'], ['passagem', 'Roma → Rio', 4923.26, 'BRL'],
    ['transporte', 'Avião Madri → Londres', 102.65, 'EUR', '2026-05-18'], ['transporte', 'Eurostar Londres → Paris', 243.00, 'EUR', '2026-05-21'],
    ['transporte', 'Avião Paris → Nápoles', 178.00, 'EUR', '2026-05-24'], ['transporte', 'Barca Nápoles → Sorrento', 43.65, 'EUR', '2026-05-24'],
    ['transporte', 'Barca Sorrento → Nápoles', 43.65, 'EUR', '2026-05-27'], ['transporte', 'Trem Nápoles → Roma', 36.00, 'EUR', '2026-05-27'],
    ['transporte', 'Trem Roma → Florença (ida e volta)', 222.00, 'EUR', '2026-05-29'],
    ['outros', 'ETA Reino Unido', 19.61, 'EUR'], ['outros', 'ETA Reino Unido', 19.61, 'EUR'], ['outros', 'Chip de dados móveis', 50.00, 'EUR'],
    ['passeio', 'Santiago Bernabéu', 74.10, 'EUR', '2026-05-17'], ['passeio', 'Warner Bros. Studio (Harry Potter)', 273.47, 'EUR', '2026-05-19'],
    ['passeio', 'Rio Sena', 32.30, 'EUR', '2026-05-21'], ['passeio', 'Ópera Garnier', 53.00, 'EUR', '2026-05-21'], ['passeio', 'Louvre', 64.00, 'EUR', '2026-05-22'],
    ['passeio', 'Passeio em Capri', 114.00, 'EUR', '2026-05-26'], ['passeio', 'Coliseu', 48.45, 'EUR', '2026-05-28'],
    ['passeio', 'Aula de culinária em Florença', 49.97, 'EUR', '2026-05-29'], ['passeio', 'Vaticano', 61.75, 'EUR', '2026-05-30'],
  ];
  return { expenses: rows.map(ex('pago')), fx: [{ id: uid(), date: '2025-11-09', brl: 1500, amount: 232.70, currency: 'EUR' }] };
}

export function finance2027(): Finance {
  const paid: X[] = [
    ['passagem', 'Iberia Rio → Londres → Rio', 10159.04, 'BRL', '2027-04-21'],
    ['transporte', 'Voo Londres → Amsterdã (Omio)', 1331.53, 'BRL', '2027-04-24'],
    ['transporte', 'Trem Amsterdã → Bruxelas', 428.16, 'BRL', '2027-04-26'],
    ['transporte', 'Voo Bruxelas → Milão (Omio, ITA)', 955.18, 'BRL', '2027-04-28'],
    ['transporte', 'Voo Milão → Londres (Omio, ITA)', 1160.81, 'BRL', '2027-05-02'],
  ];
  const planned: X[] = [
    ['hospedagem', 'ibis Heathrow 22 a 24/04', 1025.93, 'BRL', '2027-04-22', 'Pago no hotel, em libras'],
    ['hospedagem', 'Best Western Amsterdam', 2736.00, 'BRL', '2027-04-24', 'Pago no hotel, em euros'],
    ['hospedagem', 'Bedford Hotel Brussels', 1808.00, 'BRL', '2027-04-26', 'Pago no hotel, em euros'],
    ['hospedagem', 'Hotel Bolzano', 3781.00, 'BRL', '2027-04-28', 'Pago no hotel, em euros'],
    ['hospedagem', 'Studios2Let 02 a 08/05', 5109.00, 'BRL', '2027-05-02', 'Pago no hotel, em libras'],
    ['hospedagem', 'ibis Heathrow 08/05', 487.00, 'BRL', '2027-05-08', 'Pago no hotel, em libras'],
    ['transporte', 'Trem Londres ↔ Manchester', 97, 'EUR', undefined, 'Estimativa da Omio'],
    ['passeio', 'Casa de Anne Frank', 33, 'EUR', undefined, 'Média'], ['passeio', 'Museu Van Gogh', 54, 'EUR', undefined, 'Média'],
    ['passeio', 'Heineken Experience', 50, 'EUR', undefined, 'Média'], ['passeio', 'Passeio de barco pelos canais', 36, 'EUR', undefined, 'Média'],
    ['passeio', 'Belgian Beer World', 44, 'EUR', undefined, 'Média'], ['passeio', 'Museu do Chocolate (Bruxelas)', 32, 'EUR', undefined, 'Média'],
    ['passeio', 'Old Trafford', 72, 'EUR', undefined, 'Média'], ['outros', 'Chip de dados', 300, 'BRL', undefined, 'Média'],
  ];
  return { expenses: [...paid.map(ex('pago')), ...planned.map(ex('previsto'))], fx: [{ id: uid(), date: '2026-10-05', brl: 999.96, amount: 178.33, currency: 'EUR' }] };
}

/** Lista inicial da Eurotrip 2027: o que já foi comprado e o que falta. Sem preços inventados. */
export function purchases2027(): Purchase[] {
  const P = (kind: Purchase['kind'], name: string, city: string, date: string | undefined, site: string, extra: Partial<Purchase> = {}): Purchase =>
    ({ id: uid(), kind, name, city, date, site, people: 2, status: 'pesquisando', prices: [], ...extra });
  return [
    P('passeio', 'Casa de Anne Frank', 'Amsterdã', '2027-04-24', 'Site oficial', { url: 'https://www.annefrank.org/', note: 'Só vende pelo site oficial, com horário marcado.' }),
    P('passeio', 'Museu Van Gogh', 'Amsterdã', undefined, 'Site oficial', { url: 'https://www.vangoghmuseum.nl/' }),
    P('passeio', 'Heineken Experience', 'Amsterdã', undefined, 'Site oficial', { url: 'https://www.heinekenexperience.com/' }),
    P('passeio', 'Keukenhof (ingresso + ônibus)', 'Amsterdã', '2027-04-25', 'Site oficial', { url: 'https://keukenhof.nl/' }),
    P('passeio', 'Passeio de barco pelos canais', 'Amsterdã', undefined, 'GetYourGuide'),
    P('passeio', 'Basilica di San Marco (horário marcado)', 'Veneza', '2027-04-30', 'Site oficial'),
    P('passeio', 'Peça no West End', 'Londres', undefined, 'Site oficial'),
    P('transporte', 'Trem Amsterdam Zuid → Bruxelles-Midi (9516, 07:04)', 'Amsterdã', '2027-04-26', 'Site da empresa', { status: 'comprado', paid: { value: 60, currency: 'EUR' }, note: '€ 30 por pessoa, NS International.' }),
    P('transporte', 'Trem Milão → Varenna-Esino (ida e volta)', 'Lago di Como', '2027-04-29', 'Site da empresa', { note: 'Trenord, trem regional. Também vende na estação.' }),
    P('transporte', 'Barco Varenna ↔ Bellagio', 'Lago di Como', '2027-04-29', 'Site da empresa', { note: 'Navigazione Laghi. Costuma ser comprado no próprio píer.' }),
    P('transporte', 'Trem Milão ↔ Veneza (Frecciarossa ou Italo)', 'Veneza', '2027-04-30', 'Omio'),
    P('transporte', 'Trem Milão ↔ Tirano', 'St. Moritz', '2027-05-01', 'Site da empresa', { note: 'Trenord, trem regional.' }),
    P('transporte', 'Bernina Express Tirano → St. Moritz (reserva de assento)', 'St. Moritz', '2027-05-01', 'Site da empresa', { url: 'https://www.rhb.ch/', note: 'Bilhete + reserva obrigatória no Bernina Express.' }),
    P('transporte', 'Trem Londres ↔ Manchester', 'Manchester', undefined, 'Omio'),
    P('transporte', 'Trem Londres ↔ Edimburgo (King\'s Cross)', 'Edimburgo', undefined, 'Omio'),
  ];
}
