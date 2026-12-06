import { slug } from "./foglio.ts";
import type { Archivio } from "./tipi.ts";

/**
 * Il link con cui il kakebo apre il dettaglio di una spesa:
 *   https://stefanopirone.github.io/agora/#spesa?data=2026-12-05&negozio=oasi&importo=82.99
 * `data` e `negozio` (id della catena) sono obbligatori; `importo` serve a scegliere
 * quando lo stesso giorno ci sono più scontrini della stessa catena, e può essere
 * il totale o la parte pagata con un metodo (buoni pasto o bancomat).
 */
export interface Richiesta {
  data: string;
  negozio: string;
  importo: number | null;
}

export function leggiLink(hash: string): Richiesta | null {
  const m = /^#spesa\?(.*)$/.exec(hash);
  if (!m) return null;
  const q = new URLSearchParams(m[1]);
  const data = q.get("data") ?? "";
  // Come gli id delle catene nel file: "Oasi" → "oasi", "Conad City" → "conad-city"
  const negozio = slug(q.get("negozio") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !negozio) return null;
  const n = Number(q.get("importo"));
  return { data, negozio, importo: q.has("importo") && Number.isFinite(n) && n !== 0 ? Math.abs(n) : null };
}

/** Lo scontrino che il link indica, o null se nei dati non c'è (o non si capisce quale). */
export function trovaScontrino(a: Archivio, r: Richiesta): string | null {
  const stessi = a.scontrini.filter((s) => s.data === r.data && s.negozio === r.negozio);
  if (stessi.length === 0) return null;
  if (r.importo !== null) {
    const uguale = (x: number) => Math.abs(x - r.importo!) < 0.005;
    const giusto = stessi.find((s) => uguale(s.totale) || s.pagamenti.some((p) => uguale(p.importo)));
    if (giusto) return giusto.id;
  }
  return stessi.length === 1 ? stessi[0]!.id : null;
}
