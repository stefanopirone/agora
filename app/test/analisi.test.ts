import { describe, expect, it } from "vitest";
import { andamento, confrontaProdotto, formatoVariante, confrontaTipologia, elencoConfronti, prodottiReparto, repartoPerNegozio, righeAnalisi, speseReparti, tipologie } from "../src/analisi.ts";
import { archivioDemo } from "../src/demo.ts";
import { FORMATO, NEGOZI, REPARTI, type Archivio, type Riga, type Scontrino } from "../src/tipi.ts";

const riga = (prodotto: string, pagato: number, q: number | null, prezzoUnitario = pagato, sconto = 0, pezzi = 1, marcaFormato?: string): Riga => ({
  prodotto,
  pezzi,
  quantitaPerPezzo: q,
  prezzoUnitario,
  sconto,
  pagato,
  ...(marcaFormato ? { marcaFormato } : {}),
});

const sc = (id: string, data: string, negozio: string, righe: Riga[], scontiTotale: Scontrino["scontiTotale"] = []): Scontrino => ({
  id,
  data,
  negozio,
  totale: Math.round((righe.reduce((t, r) => t + r.pagato, 0) + scontiTotale.reduce((t, s) => t + s.importo, 0)) * 100) / 100,
  pagamenti: [],
  righe,
  scontiTotale,
});

// Numeri inventati.
const archivio: Archivio = {
  formato: FORMATO,
  generato: "2026-12-05T18:00:00Z",
  negozi: NEGOZI,
  reparti: REPARTI,
  prodotti: [
    { id: "yogurt-greco", nome: "Yogurt greco", reparto: "colazione", tipologia: "Yogurt greco", unita: "kg" },
    { id: "birra-a", nome: "Birra A", reparto: "bevande", tipologia: "Birra", unita: "l" },
    { id: "birra-b", nome: "Birra B", reparto: "bevande", tipologia: "Birra", unita: "l" },
    { id: "tacchino", nome: "Tacchino", reparto: "carne", tipologia: "Pollame", unita: "kg" },
    { id: "gnocchi", nome: "Gnocchi", reparto: "banco", tipologia: "Pasta fresca", unita: "kg" },
  ],
  scontrini: [
    sc("S1", "2026-11-20", "conad", [riga("yogurt-greco", 2.6, 0.17, 1.3, 0, 2)]),
    sc("S2", "2026-12-05", "conad", [riga("yogurt-greco", 1.4, 0.17, 1.4), riga("gnocchi", 3, 0.5, 3, 0, 1, "500 g"), riga("gnocchi", 4, 0.8, 4, 0, 1, "800 g")]),
    sc("S3", "2026-12-05", "oasi", [riga("yogurt-greco", 1.8, 0.15, 0.9, 0, 2), riga("tacchino", 3, 0.3, 5, 2), riga("birra-a", 3, 0.5, 1.5, 0, 2)], [{ descrizione: "Buono", importo: -5 }]),
    sc("S4", "2026-12-06", "lidl", [riga("birra-b", 6.5, 0.75, 3.25, 0, 2), riga("tacchino", 4, 0.4), riga("gnocchi", 2, null)]),
  ],
};
const righe = righeAnalisi(archivio);
const dicembre = { vista: "mese" as const, anno: 2026, mese: 12 };

describe("reparti", () => {
  it("divide la spesa per reparto e la confronta con il mese prima", () => {
    const r = speseReparti(archivio, righe, dicembre);
    const colazione = r.voci.find((v) => v.reparto.id === "colazione")!;
    expect(colazione).toMatchObject({ totale: 3.2, precedente: 2.6 });
    expect(r.voci[0]!.reparto.id).toBe("bevande");
    expect(r.totale).toBe(28.7);
    expect(r.scontiTotale).toBe(-5);
    expect(speseReparti(archivio, righe, dicembre, "lidl").totale).toBe(12.5);
  });

  it("dove si compra un reparto, mese per mese e prodotto per prodotto", () => {
    expect(repartoPerNegozio(righe, dicembre, "carne", NEGOZI).map((x) => [x.negozio.id, x.totale])).toEqual([
      ["lidl", 4],
      ["oasi", 3],
    ]);
    const mesi = andamento(righe, "colazione", dicembre);
    expect(mesi).toHaveLength(6);
    expect(mesi.at(-2)).toMatchObject({ mese: 11, totale: 2.6 });
    expect(mesi.at(-1)!.perNegozio).toEqual({ conad: 1.4, oasi: 1.8 });
    const gnocchi = prodottiReparto(righe, dicembre, "banco").find((p) => p.prodotto.id === "gnocchi")!;
    // 9 € in tutto, ma il prezzo medio si calcola solo sui 1,3 kg di cui si conosce il peso
    expect(gnocchi).toMatchObject({ totale: 9, acquisti: 3, negozi: ["conad", "lidl"] });
    expect(gnocchi.quantita).toBeCloseTo(1.3);
    expect(gnocchi.medio).toBeCloseTo(7 / 1.3);
  });
});

describe("confronti", () => {
  it("stesso prodotto: si vince sul prezzo pieno per unità, con l'ultimo prezzo di ogni supermercato", () => {
    const c = confrontaProdotto(righe, "yogurt-greco")!;
    expect(c.varianti.map((v) => v.negozio)).toEqual(["oasi", "conad"]);
    expect(c.varianti[0]!.ultima.pieno).toBeCloseTo(6);
    expect(c.varianti[1]!.ultima.pieno).toBeCloseTo(1.4 / 0.17);
    // a Conad era 1,30 a novembre, 1,40 a dicembre
    expect(c.varianti[1]!.variazione).toBeCloseTo(1.4 / 1.3 - 1);
    expect(c.divario).toBeCloseTo(1.4 / 0.17 / 6 - 1);
    expect(c.vinceConSconto).toBeNull();
  });

  it("segnala quando si vince solo grazie allo sconto", () => {
    const c = confrontaProdotto(righe, "tacchino")!;
    // pieno: Lidl 10 €/kg, Oasi 16,67 €/kg; pagato a Oasi con lo sconto: 10 €/kg… non meno di Lidl
    expect(c.varianti[0]!.negozio).toBe("lidl");
    expect(c.vinceConSconto).toBeNull();
    const conSconto = confrontaProdotto(
      righeAnalisi({ ...archivio, scontrini: [...archivio.scontrini, sc("S5", "2026-12-07", "oasi", [riga("tacchino", 2.5, 0.3, 5, 2.5)])] }),
      "tacchino",
    )!;
    expect(conSconto.varianti[0]!.negozio).toBe("lidl");
    expect(conSconto.vinceConSconto?.negozio).toBe("oasi");
  });

  it("il peso della bilancia non fa una variante nuova, il formato della confezione sì", () => {
    expect(formatoVariante("Sfusa, 0,630 kg")).toBe("Sfusa");
    expect(formatoVariante("0,939 kg")).toBe("");
    expect(formatoVariante("Cavendish primo prezzo, sfuse 1,125 kg")).toBe("Cavendish primo prezzo, sfuse");
    expect(formatoVariante("Sacchetto 1,5 kg")).toBe("Sacchetto 1,5 kg");
    expect(formatoVariante("Taddei 800 g")).toBe("Taddei 800 g");
  });

  it("formati diversi nello stesso supermercato sono varianti distinte", () => {
    const c = confrontaProdotto(righe, "gnocchi")!;
    expect(c.varianti.map((v) => v.formato)).toEqual(["800 g", "500 g"]);
    expect(elencoConfronti(righe)[0]!.negozi).toBe(2);
  });

  it("per tipologia: prodotti diversi della stessa famiglia, anche filtrando un supermercato", () => {
    expect(tipologie(righe).find((t) => t.nome === "Birra")).toMatchObject({ prodotti: 2, negozi: 2 });
    const [birre] = confrontaTipologia(righe, "Birra");
    expect(birre!.unita).toBe("l");
    expect(birre!.confronto.varianti.map((v) => v.prodotto.id)).toEqual(["birra-a", "birra-b"]);
    expect(confrontaTipologia(righe, "Birra", "lidl")[0]!.confronto.varianti).toHaveLength(1);
  });

  it("i dati di esempio hanno abbastanza per reparti e confronti", () => {
    const demo = archivioDemo(new Date(2026, 11, 5));
    const r = righeAnalisi(demo);
    expect(speseReparti(demo, r, { vista: "anno", anno: 2026, mese: 12 }).voci.length).toBeGreaterThanOrEqual(8);
    expect(elencoConfronti(r).filter((c) => c.negozi > 1).length).toBeGreaterThan(10);
    for (const s of demo.scontrini) expect(s.righe.reduce((t, x) => t + x.pagato, 0)).toBeCloseTo(s.totale, 2);
  });
});
