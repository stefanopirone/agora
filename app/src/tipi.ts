/**
 * Formato "agora/1": il file che l'app importa. È descritto anche in FORMATO.md, nella radice del repo.
 * Gli importi sono in euro, i numeri con il punto decimale, le date "AAAA-MM-GG".
 */

export const FORMATO = "agora/1";

export type Unita = "kg" | "l" | "pz";

export interface Negozio {
  /** "conad", "lidl", "oasi", "tigre", "eurospin"… */
  id: string;
  nome: string;
}

export interface Reparto {
  /** "pesce", "carne", "frutta-verdura", "banco", "colazione", "dispensa", "bevande", "casalinghi" */
  id: string;
  nome: string;
}

export interface Prodotto {
  id: string;
  nome: string;
  /** id del reparto; null se non ancora classificato */
  reparto: string | null;
  /** Gruppo per i confronti "per categoria": Birra, Yogurt greco, Branzino intero… */
  tipologia: string | null;
  /** In che unità si confronta il prezzo: €/kg, €/l oppure €/pezzo */
  unita: Unita;
}

export interface Riga {
  /** id del prodotto */
  prodotto: string;
  /** La voce com'è scritta sullo scontrino */
  voce?: string;
  marcaFormato?: string;
  pezzi: number;
  /** kg, litri o pezzi contenuti in un pezzo; null se non si conosce */
  quantitaPerPezzo: number | null;
  /** Prezzo pieno di un pezzo */
  prezzoUnitario: number;
  /** Sconto sulla riga (positivo), 0 se non c'è */
  sconto: number;
  /** Quanto si è pagato davvero per la riga: pezzi × prezzo unitario − sconto */
  pagato: number;
  note?: string;
}

export interface Pagamento {
  /** "Bancomat", "Mastercard", "buoni pasto"… com'è scritto nel foglio */
  metodo: string;
  importo: number;
  buoniPasto: boolean;
}

export interface ScontoTotale {
  descrizione: string;
  /** Negativo: "Buono sconto cliente" −10 */
  importo: number;
}

export interface Scontrino {
  id: string;
  data: string;
  ora?: string;
  /** id del negozio */
  negozio: string;
  /** Il nome del punto vendita come sullo scontrino ("Conad Aura") */
  puntoVendita?: string;
  /** Indirizzo e città distinguono i punti vendita della stessa catena */
  indirizzo?: string;
  citta?: string;
  documento?: string;
  /** Totale complessivo dello scontrino, sconti compresi */
  totale: number;
  /** "Hai risparmiato" dello scontrino, se c'è */
  risparmio?: number;
  articoli?: number;
  pagamenti: Pagamento[];
  nelKakebo?: boolean;
  righe: Riga[];
  scontiTotale: ScontoTotale[];
}

export interface Archivio {
  formato: typeof FORMATO;
  /** Quando è stato generato il file (ISO 8601) */
  generato: string;
  negozi: Negozio[];
  reparti: Reparto[];
  prodotti: Prodotto[];
  scontrini: Scontrino[];
}

/** I reparti della spesa, nell'ordine in cui compaiono nell'app. */
export const REPARTI: Reparto[] = [
  { id: "pesce", nome: "Pesce" },
  { id: "carne", nome: "Carne" },
  { id: "frutta-verdura", nome: "Frutta e verdura" },
  { id: "banco", nome: "Banco salumi e formaggi" },
  { id: "colazione", nome: "Colazione" },
  { id: "dispensa", nome: "Dispensa" },
  { id: "bevande", nome: "Bevande" },
  { id: "casalinghi", nome: "Casalinghi" },
];

/** I supermercati abituali, sempre presenti nella griglia anche quando in un periodo non ci si è andati. */
export const NEGOZI: Negozio[] = [
  { id: "conad", nome: "Conad" },
  { id: "lidl", nome: "Lidl" },
  { id: "oasi", nome: "Oasi" },
  { id: "tigre", nome: "Tigre" },
  { id: "eurospin", nome: "Eurospin" },
];
