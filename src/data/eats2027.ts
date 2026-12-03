import type { DB, Eat } from '../types';

/* Lugares de comer e beber salvos pela Luana e pelo Pedro no Google Maps (listas Restaurante,
   Bar, Café, Doce e Mercado) e nos mapas do My Maps da Eurotrip 2027, separados por cidade.
   Importados em 02/12/2026. Ids fixos para não duplicar entre os aparelhos. */

type Row = [city: string, name: string, note: string, lat?: number, lng?: number];
const ROWS: Row[] = [
  // Londres
  ['Londres', 'Poppies Fish & Chips (Camden)', 'Lista Restaurante · fish & chips', 51.54097, -0.14396],
  ['Londres', 'Sketch', 'Lista Restaurante · chá da tarde na sala rosa', 51.51269, -0.14153],
  ['Londres', 'Vapiano Tower Bridge', 'Lista Restaurante', 51.5041, -0.07757],
  ["Londres", "Nando's The Brunswick", 'Lista Restaurante', 51.52435, -0.1235],
  ['Londres', 'Covent Garden Market', 'Lista Restaurante', 51.51167, -0.12233],
  ['Londres', 'Borough Market', 'Mercado de comida', 51.50558, -0.09048],
  ['Londres', 'Camden Lock Market', 'Mercado com barracas de comida', 51.54126, -0.14502],
  ['Londres', 'The George Inn', 'Pub histórico perto da London Bridge', 51.50429, -0.09044],
  ['Londres', 'Anchor Bankside', 'Pub à beira do Tâmisa', 51.50729, -0.09284],
  ["Londres", "O'Neill's Wardour Street", 'Lista Bar · Soho', 51.51135, -0.13219],
  ['Londres', 'The Devonshire', 'Lista Bar · Soho', 51.51063, -0.13534],
  ['Londres', 'The Surprise (Chelsea)', 'Lista Bar', 51.48622, -0.16307],
  ["Londres", "Gordon's Wine Bar", 'Lista Bar · o bar de vinhos mais antigo de Londres', 51.50794, -0.12331],
  ['Londres', 'Tattershall Castle', 'Lista Bar · barco-pub no Tâmisa', 51.50449, -0.12266],
  ['Londres', 'Aqua Shard', 'Lista Bar · drinque com vista', 51.50419, -0.08663],
  ['Londres', 'The Hawley Arms', 'Pub em Camden (My Maps)', 51.541, -0.144],
  ['Londres', 'The Engineer', 'Pub em Primrose Hill (My Maps)', 51.5397, -0.156],
  ["Londres", "St Stephen's Tavern", 'Pub em frente ao Big Ben (My Maps)', 51.501, -0.1243],
  ['Londres', 'The Lamb & Flag', 'Pub em Covent Garden (My Maps)', 51.5117, -0.126],
  ['Londres', 'The Churchill Arms', 'Pub florido em Kensington (My Maps)', 51.5069, -0.1949],
  ['Londres', 'The Prospect of Whitby', 'Pub antigo em Wapping (My Maps)', 51.507, -0.051],
  ['Londres', 'The White Cross', 'Pub à beira-rio em Richmond (My Maps)', 51.457, -0.307],
  ['Londres', 'The Black Dog', 'Pub em Vauxhall (lista Take pic)', undefined, undefined],
  ['Londres', 'Blank Street', 'Lista Café', 51.49446, -0.17445],
  ['Londres', 'Omotesando Koffee', 'Lista Café', 51.51658, -0.1348],
  ['Londres', 'CUP + LID', 'Lista Café', 51.51479, -0.15005],
  ['Londres', 'The Diamond Jubilee Tea Salon (Fortnum & Mason)', 'Lista Café · chá da tarde', 51.50826, -0.13827],
  ["Londres", "Ben's Cookies (Covent Garden)", 'Lista Doce', 51.51025, -0.13201],
  ["Londres", "Ben's Cookies (Bloomsbury)", 'Lista Doce', 51.51979, -0.13419],
  // Manchester
  ['Manchester', 'Mackie Mayor', 'Mercado de comida (My Maps)', 53.4864, -2.2378],
  ['Manchester', 'Peveril of the Peak', 'Pub (My Maps)', 53.4767, -2.2462],
  // Amsterdã
  ['Amsterdã', 'Fabel Friet (Damrak)', 'Lista Restaurante · batata frita', 52.37512, 4.89536],
  ['Amsterdã', 'Fabel Friet (Nieuwendijk)', 'Lista Restaurante · batata frita', 52.37866, 4.8948],
  ['Amsterdã', 'De Sluyswacht', 'Lista Bar · casinha torta à beira do canal', 52.36987, 4.90172],
  ['Amsterdã', 'Cafe De Regent van Amsterdam', 'Lista Café', 52.37576, 4.90003],
  ['Amsterdã', 'Foodhallen', 'Mercado de comida (My Maps)'],
  ['Amsterdã', 'Café Loetje', 'Almoço (My Maps)'],
  ['Amsterdã', 'Winkel 43', 'Torta de maçã (My Maps)'],
  ['Amsterdã', 'The Pancake Bakery', 'Panquecas holandesas (My Maps)'],
  ['Amsterdã', 'Haesje Claes', 'Jantar de comida holandesa (My Maps)'],
  ['Amsterdã', 'In de Wildeman', 'Bar de cervejas (My Maps)'],
  ['Amsterdã', 'Proeflokaal Arendsnest', 'Só cervejas holandesas (My Maps)'],
  ['Amsterdã', 'Wynand Fockink', 'Degustação de jenever (My Maps)'],
  ["Amsterdã", "Brouwerij 't IJ", 'Cervejaria no moinho (My Maps)'],
  ['Amsterdã', 'Brouwerij Troost Westergas', 'Cervejaria (My Maps)'],
  ['Amsterdã', 'Café Belgique', 'Bar de cervejas belgas (My Maps)'],
  // Bruxelas
  ['Bruxelas', 'Delirium Café', 'Lista Bar', 50.8485, 4.35388],
  ['Bruxelas', 'Belgian Beer World Experience', 'Lista Bar', 50.8482, 4.3499],
  // Bruges (e Gante)
  ['Bruges', '2be Bar (The Beerwall)', 'Lista Bar', 51.20747, 3.22702],
  ['Bruges', 'Chocolalino', 'Lista Doce · chocolate', 51.20772, 3.22576],
  ['Bruges', 'Dulle Griet (Gante)', 'Lista Bar · fica em Gante', 51.05657, 3.72528],
  // Milão
  ['Milão', 'Gino Sorbillo - Pizza Gourmand', 'Lista Restaurante · pizza', 45.46517, 9.19087],
  ["Milão", "All'Antico Vinaio", 'Lista Restaurante · sanduíche', 45.4613, 9.18641],
  ['Milão', 'Osteria da Fortunata (Navigli)', 'Lista Restaurante · massa fresca', 45.45181, 9.17038],
  ['Milão', 'Giacomo Arengario', 'Lista Restaurante · vista do Duomo', 45.4636, 9.19031],
  ['Milão', 'Spritz Navigli Milano', 'Lista Bar · aperitivo', 45.45199, 9.17655],
  ['Milão', 'Amorino (Duomo)', 'Lista Doce · gelato', 45.46481, 9.19013],
  ['Milão', 'Amorino (Navigli)', 'Lista Doce · gelato (estava marcado como fechado)', 45.45183, 9.17393],
];

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const CITY_Q: Record<string, string> = { 'Londres': 'London', 'Manchester': 'Manchester', 'Amsterdã': 'Amsterdam', 'Bruxelas': 'Brussels', 'Bruges': 'Bruges', 'Milão': 'Milano' };

/** v10: "Onde comer" da Eurotrip 2027 com os lugares salvos no Google Maps. Não apaga nem repete nada. */
export function patchEats(db: DB): DB {
  const done = db.patches || [];
  if (done.includes('eats-gmaps-2027-b')) return db; // b: devolve os lugares apagados por engano na sincronização de 02/12
  const trips = db.trips.map(t => {
    if (!/2027/.test(t.name)) return t;
    const have = new Set((t.eats || []).map(e => e.id));
    const names = new Set((t.eats || []).map(e => slug(e.city + ' ' + e.name)));
    const add: Eat[] = ROWS.filter(([c, n]) => !have.has('gm-' + slug(c + '-' + n)) && !names.has(slug(c + ' ' + n))).map(([city, name, note, lat, lng]) => ({
      id: 'gm-' + slug(city + '-' + name), name, city, note, q: `${name.replace(/\s*\(.*\)$/, '')}, ${CITY_Q[city] || city}`,
      geo: lat != null && lng != null ? { lat, lng } : undefined, by: 'Google Maps', ts: Date.UTC(2026, 11, 2),
    }));
    return add.length ? { ...t, eats: [...(t.eats || []), ...add] } : t;
  });
  return { ...db, trips, patches: [...done, 'eats-gmaps-2027-b'] };
}
