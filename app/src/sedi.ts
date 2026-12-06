/**
 * Punti vendita: un supermercato (catena) in un indirizzo e una città.
 * Due Conad in posti diversi sono due sedi: possono avere prezzi e promozioni diversi.
 * Uno scontrino senza indirizzo vale per la catena intera, come prima.
 */
import { NEGOZI, type Archivio, type Scontrino } from "./tipi.ts";

export interface Sede {
  id: string;
  /** id della catena: decide il colore */
  negozio: string;
  /** "Conad" */
  catena: string;
  indirizzo?: string;
  citta?: string;
  /** Scontrini in archivio: le sedi più frequentate vengono prima */
  spese: number;
}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function idSede(s: Pick<Scontrino, "negozio" | "indirizzo" | "citta">): string {
  return s.indirizzo || s.citta ? `${s.negozio}@${slug(`${s.indirizzo ?? ""} ${s.citta ?? ""}`)}` : s.negozio;
}

/**
 * Le sedi in ordine: prima le catene abituali, ognuna con le sue sedi (le più frequentate prima)
 * o, se non ci si è mai andati, una riga vuota per la catena; poi le altre catene.
 */
export function sediDa(a: Archivio): Sede[] {
  const perId = new Map<string, Sede>();
  for (const s of a.scontrini) {
    const id = idSede(s);
    const sede = perId.get(id) ?? {
      id,
      negozio: s.negozio,
      catena: a.negozi.find((n) => n.id === s.negozio)?.nome ?? NEGOZI.find((n) => n.id === s.negozio)?.nome ?? s.negozio,
      ...(s.indirizzo ? { indirizzo: s.indirizzo } : {}),
      ...(s.citta ? { citta: s.citta } : {}),
      spese: 0,
    };
    sede.spese++;
    perId.set(id, sede);
  }
  const catene = [...NEGOZI.map((n) => n.id), ...[...perId.values()].map((s) => s.negozio)].filter((id, i, tutte) => tutte.indexOf(id) === i);
  return catene.flatMap((negozio) => {
    const sue = [...perId.values()].filter((s) => s.negozio === negozio).sort((x, y) => y.spese - x.spese || (x.citta ?? "").localeCompare(y.citta ?? ""));
    if (sue.length) return sue;
    const n = NEGOZI.find((x) => x.id === negozio)!;
    return [{ id: n.id, negozio: n.id, catena: n.nome, spese: 0 }];
  });
}

/**
 * Come si chiama una sede in poco spazio: la catena e, se serve a distinguerla, la città;
 * se nella stessa città la catena ha più sedi, la via.
 */
export function luogo(sede: Sede, tutte: Sede[]): string | null {
  const sorelle = tutte.filter((s) => s.negozio === sede.negozio && s.id !== sede.id && s.spese > 0);
  if (!sorelle.length) return null;
  const stessaCitta = sorelle.some((s) => s.citta && s.citta === sede.citta);
  if (stessaCitta && sede.indirizzo) return sede.indirizzo;
  return sede.citta ?? sede.indirizzo ?? null;
}

export interface Nomi {
  /** "Conad" oppure "Conad Roseto" quando serve distinguere */
  breve: (id: string) => string;
  /** Riga piccola sotto il nome: "Roseto" / "Via Nazionale 10" / null */
  luogo: (id: string) => string | null;
  /** "Via G. di Vittorio 14, Giulianova" */
  indirizzo: (id: string) => string | null;
  /** La catena della sede, per il colore */
  catena: (id: string) => string;
  sedi: Sede[];
}

export function nomi(a: Archivio): Nomi {
  const sedi = sediDa(a);
  const perId = new Map(sedi.map((s) => [s.id, s]));
  const trova = (id: string) => perId.get(id);
  return {
    sedi,
    breve: (id) => {
      const s = trova(id);
      if (!s) return id;
      const l = luogo(s, sedi);
      return l ? `${s.catena} ${l}` : s.catena;
    },
    luogo: (id) => {
      const s = trova(id);
      return s ? luogo(s, sedi) : null;
    },
    indirizzo: (id) => {
      const s = trova(id);
      return s && (s.indirizzo || s.citta) ? [s.indirizzo, s.citta].filter(Boolean).join(", ") : null;
    },
    catena: (id) => trova(id)?.negozio ?? id.split("@")[0]!,
  };
}
