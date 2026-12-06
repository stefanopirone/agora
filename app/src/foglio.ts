/**
 * Dal foglio dati al file "agora/1".
 *
 * Il foglio ("Banca dati spesa alimentare") ha tre schede: Righe, Prodotti, Scontrini.
 * Ognuna si scarica come CSV; qui si leggono e si uniscono in un Archivio.
 * Le colonne si trovano per nome (maiuscole, accenti e simboli non contano), quelle in più si ignorano.
 * I numeri vanno bene sia all'italiana ("1.234,56") sia all'inglese ("1234.56"),
 * le date sia "05/12/2026" sia "2026-12-05".
 */
import { FORMATO, NEGOZI, REPARTI, type Archivio, type Negozio, type Pagamento, type Prodotto, type Riga, type Scontrino, type Unita } from "./tipi.ts";

export type Tabella = Record<string, string>[];

export interface Esito {
  archivio: Archivio;
  /** Problemi che non impediscono di generare il file, ma vanno guardati */
  avvisi: string[];
}

/* ---------- CSV ---------- */

/** Legge un CSV (virgola o punto e virgola, campi tra virgolette) in righe di oggetti indicizzati dall'intestazione. */
export function leggiCsv(testo: string): Tabella {
  const pulito = testo.replace(/^﻿/, "");
  const primaRiga = pulito.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primaRiga.match(/;/g)?.length ?? 0) > (primaRiga.match(/,/g)?.length ?? 0) ? ";" : ",";
  const righe: string[][] = [];
  let campo = "";
  let riga: string[] = [];
  let virgolette = false;
  for (let i = 0; i < pulito.length; i++) {
    const c = pulito[i];
    if (virgolette) {
      if (c === '"') {
        if (pulito[i + 1] === '"') {
          campo += '"';
          i++;
        } else virgolette = false;
      } else campo += c;
    } else if (c === '"') virgolette = true;
    else if (c === sep) {
      riga.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && pulito[i + 1] === "\n") i++;
      riga.push(campo);
      righe.push(riga);
      riga = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || riga.length) {
    riga.push(campo);
    righe.push(riga);
  }
  const [intestazione, ...dati] = righe;
  if (!intestazione) return [];
  return dati
    .filter((r) => r.some((v) => v.trim() !== ""))
    .map((r) => Object.fromEntries(intestazione.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

/* ---------- valori ---------- */

const chiave = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

/** Il valore della colonna che, normalizzata, si chiama come uno dei nomi dati. */
function col(r: Record<string, string>, ...nomi: string[]): string {
  const cercate = nomi.map(chiave);
  for (const [k, v] of Object.entries(r)) if (cercate.includes(chiave(k))) return v;
  return "";
}

/** "1.234,56 €" → 1234.56; "−0,70" → -0.7; "" → null */
export function numero(s: string): number | null {
  let t = s.replace(/[€\s ]/g, "").replace(/[−–]/g, "-");
  if (t === "" || t === "-") return null;
  const virgola = t.lastIndexOf(",");
  const punto = t.lastIndexOf(".");
  if (virgola > -1 && punto > -1) t = virgola > punto ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (virgola > -1) t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** "05/12/2026" o "2026-12-05" (anche con l'ora dopo) → "2026-12-05" */
export function data(s: string): string | null {
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const it = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})/);
  if (!it) return null;
  const anno = it[3]!.length === 2 ? `20${it[3]}` : it[3]!;
  return `${anno}-${it[2]!.padStart(2, "0")}-${it[1]!.padStart(2, "0")}`;
}

/** "13:54:00" → "13:54" */
export function ora(s: string): string | undefined {
  const m = s.match(/(\d{1,2})[:.](\d{2})/);
  return m ? `${m[1]!.padStart(2, "0")}:${m[2]}` : undefined;
}

const sìNo = (s: string) => /^(true|vero|si|sì|x|1|✓)$/i.test(s.trim());

export const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const tondo = (n: number) => Math.round(n * 100) / 100;

/**
 * "Bancomat" → un solo pagamento per tutto il totale.
 * "Mastercard 82,99 + buoni pasto 64,00" → due pagamenti; i buoni pasto si riconoscono dal nome.
 */
export function pagamenti(testo: string, totale: number): Pagamento[] {
  const parti = testo
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parti.length) return [];
  const letti = parti.map((p) => {
    const m = p.match(/^(.*?)\s*(-?[\d.,]+)\s*€?$/);
    const metodo = (m ? m[1]! : p).trim() || p;
    const importo = m ? numero(m[2]!) : null;
    return { metodo, importo, buoniPasto: /buon[oi]\s*pasto|ticket|\bbp\b/i.test(metodo) };
  });
  const senza = letti.filter((p) => p.importo === null);
  const noti = letti.reduce((s, p) => s + (p.importo ?? 0), 0);
  return letti.map((p) => ({
    metodo: p.metodo,
    buoniPasto: p.buoniPasto,
    importo: p.importo ?? (senza.length === 1 ? tondo(totale - noti) : 0),
  }));
}

function idReparto(nome: string): string | null {
  if (!nome.trim()) return null;
  const k = chiave(nome);
  return REPARTI.find((r) => chiave(r.nome) === k || chiave(r.id) === k)?.id ?? slug(nome);
}

function unita(s: string): Unita {
  const u = s.trim().toLowerCase();
  return u === "l" || u === "lt" || u === "litri" ? "l" : u === "pz" || u === "pezzi" ? "pz" : "kg";
}

/* ---------- conversione ---------- */

export function convertiFoglio(t: { righe: Tabella; prodotti: Tabella; scontrini: Tabella }, generato = new Date().toISOString()): Esito {
  const avvisi: string[] = [];

  // Negozi: quelli abituali più quelli che compaiono negli scontrini.
  const negozi: Negozio[] = [...NEGOZI];
  const idNegozio = (nome: string) => {
    const id = slug(nome);
    if (id && !negozi.some((n) => n.id === id)) negozi.push({ id, nome: nome.trim() });
    return id;
  };

  // Prodotti: l'anagrafica del foglio.
  const prodotti = new Map<string, Prodotto>();
  for (const r of t.prodotti) {
    const nome = col(r, "Prodotto");
    if (!nome) continue;
    const id = slug(nome);
    if (prodotti.has(id)) avvisi.push(`Prodotto "${nome}" ripetuto nell'anagrafica: tengo il primo.`);
    else
      prodotti.set(id, {
        id,
        nome,
        reparto: idReparto(col(r, "Reparto")),
        tipologia: col(r, "Tipologia") || null,
        unita: unita(col(r, "Unità", "Unita")),
      });
  }

  // Scontrini (testata).
  const scontrini = new Map<string, Scontrino>();
  for (const r of t.scontrini) {
    const id = col(r, "ID", "Scontrino");
    if (!id) continue;
    const d = data(col(r, "Data"));
    const totale = numero(col(r, "Totale €", "Totale"));
    if (!d || totale === null) {
      avvisi.push(`Scontrino ${id}: data o totale mancanti, lo salto.`);
      continue;
    }
    const s: Scontrino = {
      id,
      data: d,
      negozio: idNegozio(col(r, "Negozio")),
      totale,
      pagamenti: pagamenti(col(r, "Pagamento"), totale),
      righe: [],
      scontiTotale: [],
    };
    const o = ora(col(r, "Ora"));
    if (o) s.ora = o;
    const pv = col(r, "Punto vendita");
    if (pv) s.puntoVendita = pv;
    const ind = col(r, "Indirizzo");
    if (ind) s.indirizzo = ind;
    const citta = col(r, "Città", "Citta", "Comune");
    if (citta) s.citta = citta;
    const doc = col(r, "Documento n.", "Documento").replace(/^'/, "");
    if (doc) s.documento = doc;
    const risp = numero(col(r, "Risparmio €", "Risparmio"));
    if (risp) s.risparmio = risp;
    const art = numero(col(r, "N. articoli", "Articoli"));
    if (art) s.articoli = art;
    const k = col(r, "Nel kakebo");
    if (k) s.nelKakebo = sìNo(k);
    scontrini.set(id, s);
  }

  // Righe.
  for (const r of t.righe) {
    const idS = col(r, "Scontrino");
    const s = scontrini.get(idS);
    const nome = col(r, "Prodotto");
    const pagato = numero(col(r, "Pagato €", "Pagato"));
    if (!s) {
      avvisi.push(`Riga "${nome || col(r, "Voce sullo scontrino")}": lo scontrino "${idS}" non c'è nella scheda Scontrini.`);
      continue;
    }
    if (pagato === null) {
      avvisi.push(`Scontrino ${idS}, riga "${nome}": manca l'importo pagato.`);
      continue;
    }
    const categoria = col(r, "Categoria");
    // Sconti sul totale (buono sconto cliente): non sono prodotti.
    if (/sconti? sul totale/i.test(categoria) || (!nome && pagato < 0) || (pagato < 0 && !prodotti.has(slug(nome)))) {
      s.scontiTotale.push({ descrizione: col(r, "Voce sullo scontrino") || nome || "Sconto", importo: pagato });
      continue;
    }
    const id = slug(nome);
    if (!prodotti.has(id)) {
      avvisi.push(`Prodotto "${nome}" (scontrino ${idS}) non è nella scheda Prodotti: lo aggiungo senza reparto.`);
      prodotti.set(id, { id, nome, reparto: null, tipologia: null, unita: unita(col(r, "Unità", "Unita")) });
    }
    const pezzi = numero(col(r, "Pezzi")) ?? 1;
    const riga: Riga = {
      prodotto: id,
      pezzi,
      quantitaPerPezzo: numero(col(r, "Quantità per pezzo", "Peso/vol. per pezzo")),
      prezzoUnitario: numero(col(r, "Prezzo unitario €", "Prezzo unitario")) ?? tondo(pagato / pezzi),
      sconto: numero(col(r, "Sconto €", "Sconto")) ?? 0,
      pagato,
    };
    const voce = col(r, "Voce sullo scontrino");
    if (voce) riga.voce = voce;
    const mf = col(r, "Marca e formato");
    if (mf) riga.marcaFormato = mf;
    const note = col(r, "Note");
    if (note) riga.note = note;
    s.righe.push(riga);
  }

  // Controlli: la somma delle righe deve tornare con il totale.
  for (const s of scontrini.values()) {
    if (!s.righe.length) continue;
    const somma = tondo(s.righe.reduce((a, r) => a + r.pagato, 0) + s.scontiTotale.reduce((a, x) => a + x.importo, 0));
    if (Math.abs(somma - s.totale) > 0.011) avvisi.push(`Scontrino ${s.id}: le righe fanno ${somma.toFixed(2)} €, il totale è ${s.totale.toFixed(2)} €.`);
    const pagati = tondo(s.pagamenti.reduce((a, p) => a + p.importo, 0));
    if (s.pagamenti.length && Math.abs(pagati - s.totale) > 0.011)
      avvisi.push(`Scontrino ${s.id}: i pagamenti fanno ${pagati.toFixed(2)} €, il totale è ${s.totale.toFixed(2)} €.`);
  }

  const archivio: Archivio = {
    formato: FORMATO,
    generato,
    negozi,
    reparti: REPARTI,
    prodotti: [...prodotti.values()],
    scontrini: [...scontrini.values()].sort((a, b) => (a.data + (a.ora ?? "")).localeCompare(b.data + (b.ora ?? ""))),
  };
  return { archivio, avvisi };
}
