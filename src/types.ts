export type Status = 'Wishlist' | 'Planejamento' | 'Reservada' | 'Em andamento' | 'Concluída' | 'Arquivada';
export const STATUSES: Status[] = ['Wishlist', 'Planejamento', 'Reservada', 'Em andamento', 'Concluída', 'Arquivada'];

export type Category = 'atracao' | 'comida' | 'compras' | 'passeio' | 'foto' | 'transporte' | 'outro';
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'atracao', label: 'Atração' },
  { id: 'comida', label: 'Comida' },
  { id: 'passeio', label: 'Passeio' },
  { id: 'compras', label: 'Compras' },
  { id: 'foto', label: 'Só foto' },
  { id: 'transporte', label: 'Transporte' },
  { id: 'outro', label: 'Outro' },
];

export interface Geo { lat: number; lng: number }

/** Dados vindos do Google Places, guardados quando o lugar é localizado. */
export interface PlaceRef {
  placeId?: string;
  geo?: Geo;
  address?: string;
  mapsUrl?: string;
  /** cidade e país, para organizar a biblioteca */
  city?: string;
  country?: string;
}

export interface Item extends PlaceRef {
  id: string;
  name: string;
  note?: string;
  /** texto usado para localizar no Google Maps; null = não é um lugar */
  q?: string | null;
  time?: string;      // HH:MM
  duration?: number;  // minutos
  cost?: string;
  category: Category;
  /** coordenada aproximada, só para estimar deslocamentos até o Google localizar o lugar */
  approx?: Geo;
  done?: boolean;
  fav?: boolean;
}

export interface Day {
  date: string; // AAAA-MM-DD
  city: string;
  title?: string;
  note?: string;
  items: Item[];
}

export interface Leg {
  id: string;
  date: string;
  from: string;
  to: string;
  mode: string;
  dep?: string;
  arr?: string;
  arrDate?: string;
  note?: string;
  booked?: boolean;
  /** número do voo/trem (ex.: KL1000), empresa, preço e link da reserva */
  number?: string;
  company?: string;
  price?: { value: number; currency: Currency };
  link?: string;
  conf?: string;
  docId?: string;
  fromCode?: string;
  toCode?: string;
}

export interface Stay {
  id: string;
  city: string;
  name: string;
  checkin: string;   // AAAA-MM-DD
  checkout: string;
  q?: string;
  info: [string, string][];
  booked?: boolean;
  /** já foi pago (o gasto no Financeiro passa para pago) */
  paid?: boolean;
  link?: string;
  conf?: string;
  docId?: string;
}

export interface CheckItem { id: string; text: string; done: boolean }
export interface CheckGroup { id: string; title: string; items: CheckItem[] }

export interface TipGroup { city: string; title: string; items: string[] }

export interface Trip {
  id: string;
  name: string;
  status: Status;
  start: string;
  end: string;
  cities: string[];
  travelers?: number;
  budget?: string;
  description?: string;
  coverQuery?: string;
  days: Day[];
  legs: Leg[];
  stays: Stay[];
  checklist: CheckGroup[];
  tips: TipGroup[];
  apps: [string, string][];
  journal: Record<string, string>;
  /** lugares guardados para a viagem, ainda sem dia */
  ideas?: Item[];
  planNote?: string;
  cover?: Cover;
  cityCovers?: Record<string, Cover>;
  purchases?: Purchase[];
  finance?: Finance;
  eats?: Eat[];
  /** planilha do Google ligada ao Financeiro */
  sheet?: { id: string; at?: number; error?: string };
  /** mapas do Google My Maps ligados à viagem */
  myMaps?: { mid: string; title: string }[];
  /** guia público publicado (link para compartilhar) */
  guide?: { id: string; at: number; opts: { stays: boolean; eats: boolean; tips: boolean; notes: boolean; authors: boolean; times: boolean } };
}

export interface SavedPlace extends PlaceRef {
  id: string;
  name: string;
  note?: string;
  list: string;
  source: 'mymaps' | 'takeout' | 'manual' | 'google';
  sourceUrl?: string;
  addedAt: number;
}

export interface Photo { id: string; trip: string; day: string; caption: string; ts: number; fav?: boolean }

/** Passeios, ingressos e transportes ainda a comprar, com o histórico de preços pesquisados. */
export type Currency = 'EUR' | 'GBP' | 'CHF' | 'USD' | 'BRL';
export interface PricePoint { id: string; date: string; value: number; currency: Currency; site?: string; note?: string }
export interface Purchase {
  id: string;
  kind: 'passeio' | 'transporte';
  name: string;
  city?: string;
  date?: string;
  site?: string;
  url?: string;
  people?: number;
  status: 'pesquisando' | 'comprado';
  prices: PricePoint[];
  paid?: { value: number; currency: Currency };
  note?: string;
  /** conversa do casal sobre o passeio (com emojis) */
  comments?: { id: string; who: string; text: string; ts: number }[];
}

/** Financeiro da viagem: o que já foi pago, o que está previsto e as compras de moeda. */
export type ExpenseCat = 'hospedagem' | 'passagem' | 'transporte' | 'passeio' | 'comida' | 'compras' | 'outros';
export interface Expense {
  id: string;
  cat: ExpenseCat;
  name: string;
  value: number;
  currency: Currency;
  date?: string;
  status: 'pago' | 'previsto';
  /** quanto saiu em reais, quando se sabe (ex.: pago no cartão) */
  brl?: number;
  note?: string;
  purchaseId?: string;
  /** cidade (usada para dividir os passeios por lugar) */
  city?: string;
  /** hospedagem ligada a este gasto, e se foi marcada como paga no app (a planilha não desfaz) */
  stay?: string;
  manualPaid?: boolean;
  /** item da planilha ligado a este gasto (para não duplicar) */
  sheetRef?: string;
  /** de onde saiu o dinheiro: Wise, Revolut, dinheiro... */
  via?: string;
  /** gasto feito durante a viagem (Gastei, Atalho do iPhone ou extrato) */
  onTrip?: boolean;
  /** identificador da linha do extrato, para não importar duas vezes */
  ref?: string;
  /** quem pagou e se divide meio a meio */
  paidBy?: string;
  split?: 'half' | 'own';
  /** veio da planilha do Google */
  src?: 'planilha';
}
export interface Settle { id: string; date: string; from: string; to: string; value: number; note?: string }

/** Lugar para comer, com o voto de cada um. */
export interface Eat {
  id: string; name: string; city: string; note?: string; q?: string; geo?: Geo; placeId?: string; address?: string;
  votes?: Record<string, 'up' | 'down' | 'love'>; by?: string; visited?: boolean; price?: string; ts: number;
  /** prioridade do casal: precisamos ir, vontade, não muita */
  prio?: 'must' | 'want' | 'meh'; prioBy?: string;
}
export interface FxBuy { id: string; date: string; brl: number; amount: number; currency: Currency; where?: string }
export interface Finance { expenses: Expense[]; fx: FxBuy[]; budget?: number; settles?: Settle[]; daily?: number }

/** Busca de passagem salva, com os preços vistos em cada site. */
export interface FlightSearch { id: string; from: string; to: string; out?: string; back?: string; adults: number; flex?: boolean; note?: string; prices: PricePoint[]; ts: number }

/** Lista de desejos do casal: destinos e experiências para um dia. */
/** Meta de dinheiro guardado para uma viagem (casal, amigos ou família). */
export interface Goal { id: string; title: string; emoji?: string; target: number; currency: 'EUR' | 'GBP' | 'CHF' | 'USD' | 'BRL'; deadline?: string; who: string[]; trip?: string; note?: string; done?: boolean; ts: number; deposits: Deposit[];
  /** moeda da viagem e a cotação que queremos pagar (alerta de câmbio) */
  fx?: { cur: 'EUR' | 'GBP' | 'CHF' | 'USD'; target?: number } }
export interface Deposit { id: string; who: string; value: number; date: string; note?: string; ts: number }
export interface Wish { id: string; title: string; kind: 'destino' | 'experiência' | 'comida' | 'outro'; where?: string; priority: 1 | 2 | 3; when?: string; budget?: string; note?: string; url?: string; by?: string; done?: boolean; ts: number }

export interface Settings { mapsKey: string; mapId: string; homeCity: string; homeTz: string; theme?: 'auto' | 'light' | 'dark'; spaceName?: string; people?: [string, string]; emails?: Record<string, string>; flightKey?: string }

/** Capa escolhida: foto do aparelho ou foto do Google de um lugar. */
export type Cover = { kind: 'local'; id: string } | { kind: 'google'; q: string; idx: number };

export interface Doc { id: string; trip: string; title: string; kind: string; person?: string; name: string; type: string; size: number; ts: number }
export interface Message { id: string; author: string; text: string; ts: number; done?: boolean }
export interface Note { id: string; title: string; body: string; author: string; ts: number; /** quem criou (só essa pessoa pode apagar) */ owner?: string }

export interface DB {
  version: 1;
  trips: Trip[];
  places: SavedPlace[];
  photos: Photo[];
  settings: Settings;
  /** cidades localizadas pelo Google ao criar viagens */
  /** atualizações de dados já aplicadas neste aparelho */
  patches?: string[];
  docs?: Doc[];
  board?: Message[];
  notes?: Note[];
  wishes?: Wish[];
  flights?: FlightSearch[];
  goals?: Goal[];
  /** cidades onde o casal já esteve (mapa de lugares visitados) */
  visited?: Visited[];
  customCities?: Record<string, { lat: number; lng: number; tz: string; country: string; q: string }>;
}

export interface Visited {
  id: string;
  name: string;
  country: string;
  /** código do país (BR, GB...) para a bandeira */
  cc?: string;
  lat: number;
  lng: number;
  /** quando foram (AAAA ou AAAA-MM), opcional */
  when?: string;
  note?: string;
  by?: string;
  ts: number;
}
