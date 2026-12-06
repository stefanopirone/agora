import { idSede, sediDa, type Sede } from "./sedi.ts";
import type { Archivio, Scontrino } from "./tipi.ts";

export interface Cella {
  importo: number;
  scontrini: Scontrino[];
}

/** Una riga della griglia: un punto vendita e le sue celle (giorni del mese o mesi dell'anno), indice 0 = primo. */
export interface RigaGriglia {
  sede: Sede;
  celle: Cella[];
}

const tondo = (n: number) => Math.round(n * 100) / 100;

export const giorniNelMese = (anno: number, mese: number) => new Date(anno, mese, 0).getDate();

const vuote = (n: number): Cella[] => Array.from({ length: n }, () => ({ importo: 0, scontrini: [] }));

function griglia(a: Archivio, prefisso: string, celle: number, indice: (data: string) => number): RigaGriglia[] {
  const righe = sediDa(a).map((sede) => ({ sede, celle: vuote(celle) }));
  const perId = new Map(righe.map((r) => [r.sede.id, r]));
  for (const s of a.scontrini) {
    if (!s.data.startsWith(prefisso)) continue;
    const c = perId.get(idSede(s))?.celle[indice(s.data)];
    if (!c) continue;
    c.importo = tondo(c.importo + s.totale);
    c.scontrini.push(s);
  }
  return righe;
}

/** Vista mensile: per ogni punto vendita, un quadratino per giorno. mese da 1 a 12. */
export function grigliaMese(a: Archivio, anno: number, mese: number): RigaGriglia[] {
  return griglia(a, `${anno}-${String(mese).padStart(2, "0")}-`, giorniNelMese(anno, mese), (d) => Number(d.slice(8, 10)) - 1);
}

/** Vista annuale: per ogni punto vendita, un quadratino per mese. */
export function grigliaAnno(a: Archivio, anno: number): RigaGriglia[] {
  return griglia(a, `${anno}-`, 12, (d) => Number(d.slice(5, 7)) - 1);
}

/** Soglie fisse, così i mesi si confrontano tra loro e la legenda si legge: fino a 20 €, 50 €, 100 €, oltre. */
export const SOGLIE_IMPORTO = [20, 50, 100] as const;
/** Spese in un mese: 1, 2–3, 4–6, 7 o più. */
export const SOGLIE_CONTEGGIO = [1, 3, 6] as const;

/** 0 = nessuna spesa, poi da 1 a 4. */
export function livelloImporto(euro: number): number {
  if (euro <= 0) return 0;
  return 1 + SOGLIE_IMPORTO.filter((s) => euro > s).length;
}

export function livelloConteggio(n: number): number {
  if (n <= 0) return 0;
  return 1 + SOGLIE_CONTEGGIO.filter((s) => n > s).length;
}

export interface Riepilogo {
  totale: number;
  spese: number;
  buoniPasto: number;
  perSede: { sede: Sede; totale: number; spese: number }[];
}

export function riepiloga(righe: RigaGriglia[]): Riepilogo {
  const perSede = righe
    .map((r) => {
      const scontrini = r.celle.flatMap((c) => c.scontrini);
      return { sede: r.sede, totale: tondo(scontrini.reduce((a, s) => a + s.totale, 0)), spese: scontrini.length };
    })
    .filter((x) => x.spese > 0)
    .sort((x, y) => y.totale - x.totale);
  const tutti = righe.flatMap((r) => r.celle.flatMap((c) => c.scontrini));
  return {
    totale: tondo(perSede.reduce((a, x) => a + x.totale, 0)),
    spese: tutti.length,
    buoniPasto: tondo(tutti.reduce((a, s) => a + s.pagamenti.filter((p) => p.buoniPasto).reduce((b, p) => b + p.importo, 0), 0)),
    perSede,
  };
}

/** Da dove partire: il mese dell'ultimo scontrino, altrimenti quello di oggi. */
export function periodoIniziale(a: Archivio, oggi = new Date()): { anno: number; mese: number } {
  const ultimo = a.scontrini.reduce<string | null>((m, s) => (m === null || s.data > m ? s.data : m), null);
  if (ultimo) return { anno: Number(ultimo.slice(0, 4)), mese: Number(ultimo.slice(5, 7)) };
  return { anno: oggi.getFullYear(), mese: oggi.getMonth() + 1 };
}

/** Il mese prima o dopo. */
export function spostaMese(anno: number, mese: number, di: number): { anno: number; mese: number } {
  const t = anno * 12 + (mese - 1) + di;
  return { anno: Math.floor(t / 12), mese: (t % 12) + 1 };
}
