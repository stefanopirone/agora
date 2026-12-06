/**
 * Reparti e confronti: tutto quello che si ricava dalle righe degli scontrini.
 *
 * Regola dei confronti: si confronta il prezzo PIENO per unità (€/kg, €/l, €/pezzo).
 * Il prezzo pagato (con lo sconto) si mostra accanto, e si segnala quando cambierebbe il vincitore.
 */
import { idSede } from "./sedi.ts";
import type { Archivio, Prodotto, Reparto, Riga, Scontrino, Unita } from "./tipi.ts";

export const DA_CLASSIFICARE: Reparto = { id: "altro", nome: "Da classificare" };

export interface RigaAnalisi {
  scontrino: Scontrino;
  riga: Riga;
  prodotto: Prodotto;
  data: string;
  /** La catena */
  negozio: string;
  /** Il punto vendita (catena + indirizzo e città), vedi sedi.ts */
  sede: string;
  reparto: string;
  /** Quantità totale nell'unità del prodotto (pezzi × quantità per pezzo); null se non si conosce */
  quantita: number | null;
  /** Prezzo pieno per unità */
  pieno: number | null;
  /** Prezzo pagato per unità */
  pagatoUnita: number | null;
  scontata: boolean;
}

const tondo = (n: number) => Math.round(n * 100) / 100;

export function righeAnalisi(a: Archivio): RigaAnalisi[] {
  const prodotti = new Map(a.prodotti.map((p) => [p.id, p]));
  const out: RigaAnalisi[] = [];
  for (const s of a.scontrini) {
    for (const r of s.righe) {
      const prodotto = prodotti.get(r.prodotto) ?? { id: r.prodotto, nome: r.prodotto, reparto: null, tipologia: null, unita: "pz" as Unita };
      const q = r.quantitaPerPezzo && r.quantitaPerPezzo > 0 ? r.quantitaPerPezzo : null;
      out.push({
        scontrino: s,
        riga: r,
        prodotto,
        data: s.data,
        negozio: s.negozio,
        sede: idSede(s),
        reparto: prodotto.reparto ?? DA_CLASSIFICARE.id,
        quantita: q ? r.pezzi * q : null,
        pieno: q ? r.prezzoUnitario / q : null,
        pagatoUnita: q && r.pezzi > 0 ? r.pagato / (r.pezzi * q) : null,
        scontata: r.sconto > 0.005,
      });
    }
  }
  return out;
}

/* ---------- periodi ---------- */

export interface Periodo {
  vista: "mese" | "anno";
  anno: number;
  mese: number;
}

export function nelPeriodo(p: Periodo, data: string): boolean {
  return p.vista === "anno" ? data.startsWith(`${p.anno}-`) : data.startsWith(`${p.anno}-${String(p.mese).padStart(2, "0")}-`);
}

export function periodoPrecedente(p: Periodo): Periodo {
  if (p.vista === "anno") return { ...p, anno: p.anno - 1 };
  return p.mese === 1 ? { ...p, anno: p.anno - 1, mese: 12 } : { ...p, mese: p.mese - 1 };
}

/** Variazione relativa; null se prima non c'era niente. */
export const variazione = (ora: number, prima: number): number | null => (prima > 0 ? ora / prima - 1 : null);

/* ---------- reparti ---------- */

export interface VoceReparto {
  reparto: Reparto;
  totale: number;
  precedente: number;
  articoli: number;
}

export interface SpeseReparti {
  voci: VoceReparto[];
  totale: number;
  /** Buoni e sconti sul totale dello scontrino: non appartengono a un reparto */
  scontiTotale: number;
}

/** sede: un punto vendita, o null per tutti */
export function speseReparti(a: Archivio, righe: RigaAnalisi[], p: Periodo, sede: string | null = null): SpeseReparti {
  const prec = periodoPrecedente(p);
  const reparti = [...a.reparti, DA_CLASSIFICARE];
  const mappa = new Map(reparti.map((r) => [r.id, { reparto: r, totale: 0, precedente: 0, articoli: 0 }]));
  for (const r of righe.filter((x) => !sede || x.sede === sede)) {
    const v = mappa.get(r.reparto) ?? mappa.get(DA_CLASSIFICARE.id)!;
    if (nelPeriodo(p, r.data)) {
      v.totale += r.riga.pagato;
      v.articoli += r.riga.pezzi;
    } else if (nelPeriodo(prec, r.data)) v.precedente += r.riga.pagato;
  }
  const voci = [...mappa.values()]
    .map((v) => ({ ...v, totale: tondo(v.totale), precedente: tondo(v.precedente) }))
    .filter((v) => v.totale > 0 || v.precedente > 0)
    .sort((x, y) => y.totale - x.totale || y.precedente - x.precedente);
  const scontiTotale = tondo(
    a.scontrini
      .filter((s) => nelPeriodo(p, s.data) && (!sede || idSede(s) === sede))
      .reduce((t, s) => t + s.scontiTotale.reduce((u, x) => u + x.importo, 0), 0),
  );
  return { voci, totale: tondo(voci.reduce((t, v) => t + v.totale, 0)), scontiTotale };
}

/** Quanto si è speso in un reparto in ogni punto vendita. */
export function repartoPerSede(righe: RigaAnalisi[], p: Periodo, reparto: string): { sede: string; totale: number }[] {
  const tot = new Map<string, number>();
  for (const r of righe) if (r.reparto === reparto && nelPeriodo(p, r.data)) tot.set(r.sede, (tot.get(r.sede) ?? 0) + r.riga.pagato);
  return [...tot.entries()].map(([sede, t]) => ({ sede, totale: tondo(t) })).sort((x, y) => y.totale - x.totale);
}

export interface MeseAndamento {
  anno: number;
  mese: number;
  perNegozio: Record<string, number>;
  totale: number;
}

/** Spesa mese per mese in un reparto (o in tutti, con reparto null), divisa per catena; sede filtra un punto vendita. */
export function andamento(righe: RigaAnalisi[], reparto: string | null, p: Periodo, sede: string | null = null): MeseAndamento[] {
  // Nella vista annuale i 12 mesi dell'anno; in quella mensile gli ultimi 6 mesi fino a quello scelto.
  const mesi: { anno: number; mese: number }[] = [];
  if (p.vista === "anno") for (let m = 1; m <= 12; m++) mesi.push({ anno: p.anno, mese: m });
  else
    for (let k = 5; k >= 0; k--) {
      const t = p.anno * 12 + (p.mese - 1) - k;
      mesi.push({ anno: Math.floor(t / 12), mese: (t % 12) + 1 });
    }
  return mesi.map(({ anno, mese }) => {
    const prefisso = `${anno}-${String(mese).padStart(2, "0")}-`;
    const perNegozio: Record<string, number> = {};
    for (const r of righe) {
      if (!r.data.startsWith(prefisso) || (reparto && r.reparto !== reparto) || (sede && r.sede !== sede)) continue;
      perNegozio[r.negozio] = tondo((perNegozio[r.negozio] ?? 0) + r.riga.pagato);
    }
    return { anno, mese, perNegozio, totale: tondo(Object.values(perNegozio).reduce((t, v) => t + v, 0)) };
  });
}

export interface VoceProdotto {
  prodotto: Prodotto;
  totale: number;
  /** Quantità comprata, dove si conosce */
  quantita: number;
  acquisti: number;
  /** I punti vendita dove è stato comprato */
  sedi: string[];
  /** Prezzo medio pagato per unità (sulle righe con quantità nota) */
  medio: number | null;
}

export function prodottiReparto(righe: RigaAnalisi[], p: Periodo, reparto: string, sede: string | null = null): VoceProdotto[] {
  const mappa = new Map<string, VoceProdotto & { pagatoNoto: number }>();
  for (const r of righe) {
    if (r.reparto !== reparto || !nelPeriodo(p, r.data) || (sede && r.sede !== sede)) continue;
    const v = mappa.get(r.prodotto.id) ?? { prodotto: r.prodotto, totale: 0, quantita: 0, acquisti: 0, sedi: [], medio: null, pagatoNoto: 0 };
    v.totale += r.riga.pagato;
    v.acquisti += 1;
    if (r.quantita) {
      v.quantita += r.quantita;
      v.pagatoNoto += r.riga.pagato;
    }
    if (!v.sedi.includes(r.sede)) v.sedi.push(r.sede);
    mappa.set(r.prodotto.id, v);
  }
  return [...mappa.values()]
    .map(({ pagatoNoto, ...v }) => ({ ...v, totale: tondo(v.totale), medio: v.quantita > 0 ? pagatoNoto / v.quantita : null }))
    .sort((x, y) => y.totale - x.totale);
}

/* ---------- confronti ---------- */

export interface Osservazione {
  data: string;
  pieno: number;
  pagato: number;
  scontata: boolean;
}

/** Un prodotto in un punto vendita, in un formato: "Gnocchi di patate · Conad Giulianova · Taddei 800 g". */
export interface Variante {
  chiave: string;
  prodotto: Prodotto;
  /** La catena, per il colore */
  negozio: string;
  /** Il punto vendita */
  sede: string;
  formato: string;
  osservazioni: Osservazione[];
  ultima: Osservazione;
  /** Prezzo pieno: ultimo rispetto al primo osservato; null con una sola osservazione */
  variazione: number | null;
}

export interface Confronto {
  prodotto: Prodotto;
  /** Dalla più conveniente a prezzo pieno */
  varianti: Variante[];
  /** In quanti punti vendita */
  sedi: number;
  /** Quanto costa in più la variante più cara rispetto alla più economica, a prezzo pieno */
  divario: number | null;
  /** Se con lo sconto vincerebbe un'altra variante */
  vinceConSconto: Variante | null;
}

/**
 * Il formato che distingue una variante: "Taddei 800 g" sì, il peso letto dalla bilancia no.
 * "Sfusa, 0,630 kg" → "Sfusa"; "0,939 kg" → ""; "Sacchetto 1,5 kg" resta com'è.
 */
export function formatoVariante(s: string | undefined): string {
  return (s ?? "")
    .replace(/,?\s*\d+[.,]\d{3}\s*kg\b/gi, "")
    .replace(/^[\s,]+|[\s,]+$/g, "");
}

function varianti(righe: RigaAnalisi[]): Variante[] {
  const mappa = new Map<string, Omit<Variante, "ultima" | "variazione">>();
  for (const r of righe) {
    if (r.pieno === null || r.pagatoUnita === null) continue;
    const formato = formatoVariante(r.riga.marcaFormato);
    const chiave = `${r.prodotto.id}|${r.sede}|${formato}`;
    const v = mappa.get(chiave) ?? { chiave, prodotto: r.prodotto, negozio: r.negozio, sede: r.sede, formato, osservazioni: [] };
    v.osservazioni.push({ data: r.data, pieno: r.pieno, pagato: r.pagatoUnita, scontata: r.scontata });
    mappa.set(chiave, v);
  }
  return [...mappa.values()].map((v) => {
    const oss = v.osservazioni.sort((x, y) => x.data.localeCompare(y.data));
    const prima = oss[0]!;
    const ultima = oss[oss.length - 1]!;
    return { ...v, osservazioni: oss, ultima, variazione: oss.length > 1 && prima.pieno > 0 ? ultima.pieno / prima.pieno - 1 : null };
  });
}

function confronta(prodotto: Prodotto, vs: Variante[]): Confronto {
  const ordinate = [...vs].sort((x, y) => x.ultima.pieno - y.ultima.pieno);
  const primo = ordinate[0]!;
  const ultimo = ordinate[ordinate.length - 1]!;
  const piùEconomicaPagata = [...vs].sort((x, y) => x.ultima.pagato - y.ultima.pagato)[0]!;
  const vinceConSconto = piùEconomicaPagata !== primo && piùEconomicaPagata.ultima.pagato < primo.ultima.pieno - 0.005 ? piùEconomicaPagata : null;
  return {
    prodotto,
    varianti: ordinate,
    sedi: new Set(vs.map((v) => v.sede)).size,
    divario: ordinate.length > 1 && primo.ultima.pieno > 0 ? ultimo.ultima.pieno / primo.ultima.pieno - 1 : null,
    vinceConSconto,
  };
}

/** Tutti i prodotti con un prezzo per unità: prima quelli visti in più supermercati, poi quelli con più formati. */
export function elencoConfronti(righe: RigaAnalisi[]): Confronto[] {
  const perProdotto = new Map<string, Variante[]>();
  for (const v of varianti(righe)) perProdotto.set(v.prodotto.id, [...(perProdotto.get(v.prodotto.id) ?? []), v]);
  return [...perProdotto.values()]
    .map((vs) => confronta(vs[0]!.prodotto, vs))
    .sort((x, y) => y.sedi - x.sedi || y.varianti.length - x.varianti.length || (y.divario ?? 0) - (x.divario ?? 0) || x.prodotto.nome.localeCompare(y.prodotto.nome));
}

export function confrontaProdotto(righe: RigaAnalisi[], prodotto: string): Confronto | null {
  const vs = varianti(righe.filter((r) => r.prodotto.id === prodotto));
  return vs.length ? confronta(vs[0]!.prodotto, vs) : null;
}

export interface Tipologia {
  nome: string;
  reparto: string;
  prodotti: number;
  sedi: number;
}

export function tipologie(righe: RigaAnalisi[]): Tipologia[] {
  const mappa = new Map<string, { nome: string; reparto: string; prodotti: Set<string>; sedi: Set<string> }>();
  for (const r of righe) {
    const t = r.prodotto.tipologia;
    if (!t || r.pieno === null) continue;
    const v = mappa.get(t) ?? { nome: t, reparto: r.reparto, prodotti: new Set(), sedi: new Set() };
    v.prodotti.add(r.prodotto.id);
    v.sedi.add(r.sede);
    mappa.set(t, v);
  }
  return [...mappa.values()]
    .map((v) => ({ nome: v.nome, reparto: v.reparto, prodotti: v.prodotti.size, sedi: v.sedi.size }))
    .sort((x, y) => y.prodotti - x.prodotti || y.sedi - x.sedi || x.nome.localeCompare(y.nome));
}

/** Una tipologia (le birre): tutte le varianti, divise per unità di confronto, dalla più conveniente a prezzo pieno. */
export function confrontaTipologia(righe: RigaAnalisi[], tipologia: string, sede: string | null = null): { unita: Unita; confronto: Confronto }[] {
  const vs = varianti(righe.filter((r) => r.prodotto.tipologia === tipologia && (!sede || r.sede === sede)));
  const perUnita = new Map<Unita, Variante[]>();
  for (const v of vs) perUnita.set(v.prodotto.unita, [...(perUnita.get(v.prodotto.unita) ?? []), v]);
  return [...perUnita.entries()].map(([unita, gruppo]) => ({
    unita,
    confronto: confronta({ id: tipologia, nome: tipologia, reparto: null, tipologia, unita }, gruppo),
  }));
}
