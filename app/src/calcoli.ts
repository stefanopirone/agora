import { NEGOZI, type Archivio, type Negozio, type Scontrino } from "./tipi.ts";

export interface Cella {
  importo: number;
  scontrini: Scontrino[];
}

/** Una riga della griglia: un negozio e le sue celle (giorni del mese o mesi dell'anno), indice 0 = primo. */
export interface RigaGriglia {
  negozio: Negozio;
  celle: Cella[];
}

const tondo = (n: number) => Math.round(n * 100) / 100;

export const giorniNelMese = (anno: number, mese: number) => new Date(anno, mese, 0).getDate();

/** I negozi abituali, sempre, e dopo quelli che compaiono negli scontrini. */
export function negoziInGriglia(a: Archivio): Negozio[] {
  const elenco = [...NEGOZI];
  for (const s of a.scontrini) {
    if (elenco.some((n) => n.id === s.negozio)) continue;
    elenco.push(a.negozi.find((n) => n.id === s.negozio) ?? { id: s.negozio, nome: s.negozio });
  }
  return elenco;
}

const vuote = (n: number): Cella[] => Array.from({ length: n }, () => ({ importo: 0, scontrini: [] }));

/** Vista mensile: per ogni negozio, un quadratino per giorno. mese da 1 a 12. */
export function grigliaMese(a: Archivio, anno: number, mese: number): RigaGriglia[] {
  const prefisso = `${anno}-${String(mese).padStart(2, "0")}-`;
  const n = giorniNelMese(anno, mese);
  return negoziInGriglia(a).map((negozio) => {
    const celle = vuote(n);
    for (const s of a.scontrini) {
      if (s.negozio !== negozio.id || !s.data.startsWith(prefisso)) continue;
      const c = celle[Number(s.data.slice(8, 10)) - 1]!;
      c.importo = tondo(c.importo + s.totale);
      c.scontrini.push(s);
    }
    return { negozio, celle };
  });
}

/** Vista annuale: per ogni negozio, un quadratino per mese. */
export function grigliaAnno(a: Archivio, anno: number): RigaGriglia[] {
  const prefisso = `${anno}-`;
  return negoziInGriglia(a).map((negozio) => {
    const celle = vuote(12);
    for (const s of a.scontrini) {
      if (s.negozio !== negozio.id || !s.data.startsWith(prefisso)) continue;
      const c = celle[Number(s.data.slice(5, 7)) - 1]!;
      c.importo = tondo(c.importo + s.totale);
      c.scontrini.push(s);
    }
    return { negozio, celle };
  });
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
  perNegozio: { negozio: Negozio; totale: number; spese: number }[];
}

export function riepiloga(righe: RigaGriglia[]): Riepilogo {
  const perNegozio = righe
    .map((r) => {
      const scontrini = r.celle.flatMap((c) => c.scontrini);
      return { negozio: r.negozio, totale: tondo(scontrini.reduce((a, s) => a + s.totale, 0)), spese: scontrini.length };
    })
    .filter((x) => x.spese > 0)
    .sort((x, y) => y.totale - x.totale);
  const tutti = righe.flatMap((r) => r.celle.flatMap((c) => c.scontrini));
  return {
    totale: tondo(perNegozio.reduce((a, x) => a + x.totale, 0)),
    spese: tutti.length,
    buoniPasto: tondo(tutti.reduce((a, s) => a + s.pagamenti.filter((p) => p.buoniPasto).reduce((b, p) => b + p.importo, 0), 0)),
    perNegozio,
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
