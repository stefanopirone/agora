import { describe, expect, it } from "vitest";
import { grigliaAnno, grigliaMese, livelloConteggio, livelloImporto, periodoIniziale, riepiloga, spostaMese } from "../src/calcoli.ts";
import { archivioDemo } from "../src/demo.ts";
import { leggiArchivio, FileNonValido } from "../src/importa.ts";
import { FORMATO, NEGOZI, REPARTI, type Archivio, type Scontrino } from "../src/tipi.ts";

const sc = (id: string, data: string, negozio: string, totale: number, buoni = 0): Scontrino => ({
  id,
  data,
  negozio,
  totale,
  pagamenti: buoni ? [{ metodo: "Bancomat", importo: totale - buoni, buoniPasto: false }, { metodo: "buoni pasto", importo: buoni, buoniPasto: true }] : [{ metodo: "Bancomat", importo: totale, buoniPasto: false }],
  righe: [],
  scontiTotale: [],
});

const archivio: Archivio = {
  formato: FORMATO,
  generato: "2026-12-05T18:00:00Z",
  negozi: [...NEGOZI, { id: "coop", nome: "Coop" }],
  reparti: REPARTI,
  prodotti: [],
  scontrini: [
    sc("S001", "2026-12-05", "conad", 31.4),
    sc("S002", "2026-12-05", "lidl", 67.3, 48),
    sc("S003", "2026-12-05", "oasi", 120.5, 48),
    sc("S004", "2026-12-05", "oasi", 3.5),
    sc("S005", "2026-11-28", "coop", 12),
  ],
};

describe("griglia", () => {
  it("mensile: un quadratino per giorno, importi sommati nello stesso giorno", () => {
    const righe = grigliaMese(archivio, 2026, 12);
    expect(righe.map((r) => r.negozio.id)).toEqual(["conad", "lidl", "oasi", "tigre", "eurospin", "coop"]);
    expect(righe[0]!.celle).toHaveLength(31);
    const oasi = righe.find((r) => r.negozio.id === "oasi")!;
    expect(oasi.celle[4]).toMatchObject({ importo: 124 });
    expect(oasi.celle[4]!.scontrini).toHaveLength(2);
    expect(grigliaMese(archivio, 2027, 2)[0]!.celle).toHaveLength(28);
  });

  it("annuale: un quadratino per mese", () => {
    const righe = grigliaAnno(archivio, 2026);
    expect(righe[0]!.celle).toHaveLength(12);
    expect(righe.find((r) => r.negozio.id === "oasi")!.celle[11]!.scontrini).toHaveLength(2);
    expect(righe.find((r) => r.negozio.id === "coop")!.celle[10]!.importo).toBe(12);
  });

  it("intensità: importo nel mese, numero di spese nell'anno", () => {
    expect([0, 12, 20, 20.01, 31.4, 67.3, 120.5].map(livelloImporto)).toEqual([0, 1, 1, 2, 2, 3, 4]);
    expect([0, 1, 2, 3, 4, 6, 7, 12].map(livelloConteggio)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("riepilogo del mese, buoni pasto compresi", () => {
    const r = riepiloga(grigliaMese(archivio, 2026, 12));
    expect(r).toMatchObject({ totale: 222.7, spese: 4, buoniPasto: 96 });
    expect(r.perNegozio.map((x) => x.negozio.id)).toEqual(["oasi", "lidl", "conad"]);
  });

  it("parte dal mese dell'ultimo scontrino e si sposta tra gli anni", () => {
    expect(periodoIniziale(archivio)).toEqual({ anno: 2026, mese: 12 });
    expect(spostaMese(2026, 12, 1)).toEqual({ anno: 2027, mese: 1 });
    expect(spostaMese(2027, 1, -1)).toEqual({ anno: 2026, mese: 12 });
  });
});

describe("import", () => {
  it("accetta un archivio agora/1 e completa i campi mancanti", () => {
    const a = leggiArchivio(JSON.stringify({ formato: FORMATO, scontrini: [{ id: "S1", data: "2026-12-05", negozio: "lidl", totale: 10 }] }));
    expect(a.scontrini[0]).toMatchObject({ righe: [], pagamenti: [], scontiTotale: [] });
    expect(a.negozi).toEqual(NEGOZI);
  });

  it("rifiuta file sbagliati con un messaggio comprensibile", () => {
    expect(() => leggiArchivio("non json")).toThrow(FileNonValido);
    expect(() => leggiArchivio(JSON.stringify({ formato: "altro/1", scontrini: [] }))).toThrow(/sconosciuto/);
    expect(() => leggiArchivio(JSON.stringify({ formato: FORMATO, scontrini: [{ id: "S1", data: "05/12/2026", negozio: "lidl", totale: 1 }] }))).toThrow(/AAAA-MM-GG/);
  });

  it("i dati di esempio sono un archivio valido e sempre uguali", () => {
    const oggi = new Date(2026, 11, 5);
    const a = archivioDemo(oggi);
    expect(leggiArchivio(JSON.stringify(a)).scontrini).toHaveLength(a.scontrini.length);
    expect(a.scontrini.length).toBeGreaterThan(40);
    expect(archivioDemo(oggi)).toEqual(a);
  });
});
