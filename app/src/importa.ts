import { FORMATO, NEGOZI, REPARTI, type Archivio, type Scontrino } from "./tipi.ts";

export class FileNonValido extends Error {}

const èOggetto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const èData = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const èNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/**
 * Controlla un file "agora/1" prima di salvarlo sul telefono.
 * Rifiuta quello che l'app non saprebbe mostrare; tollera i campi in più (versioni future del formato).
 */
export function leggiArchivio(testo: string): Archivio {
  let dati: unknown;
  try {
    dati = JSON.parse(testo);
  } catch {
    throw new FileNonValido("Il file non è un JSON valido.");
  }
  if (!èOggetto(dati)) throw new FileNonValido("Il file non contiene un archivio.");
  if (dati.formato !== FORMATO) throw new FileNonValido(`Formato "${String(dati.formato)}" sconosciuto: mi aspetto "${FORMATO}".`);
  if (!Array.isArray(dati.scontrini)) throw new FileNonValido("Mancano gli scontrini.");

  const scontrini: Scontrino[] = dati.scontrini.map((s: unknown, i: number) => {
    if (!èOggetto(s) || typeof s.id !== "string" || !èData(s.data) || typeof s.negozio !== "string" || !èNumero(s.totale))
      throw new FileNonValido(`Lo scontrino n. ${i + 1} non ha id, data (AAAA-MM-GG), negozio e totale.`);
    return {
      ...s,
      pagamenti: Array.isArray(s.pagamenti) ? s.pagamenti : [],
      righe: Array.isArray(s.righe) ? s.righe : [],
      scontiTotale: Array.isArray(s.scontiTotale) ? s.scontiTotale : [],
    } as Scontrino;
  });

  return {
    formato: FORMATO,
    generato: typeof dati.generato === "string" ? dati.generato : new Date().toISOString(),
    negozi: Array.isArray(dati.negozi) && dati.negozi.length ? (dati.negozi as Archivio["negozi"]) : NEGOZI,
    reparti: Array.isArray(dati.reparti) && dati.reparti.length ? (dati.reparti as Archivio["reparti"]) : REPARTI,
    prodotti: Array.isArray(dati.prodotti) ? (dati.prodotti as Archivio["prodotti"]) : [],
    scontrini,
  };
}
