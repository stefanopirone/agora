import { describe, expect, it } from "vitest";
import { righeAnalisi, confrontaProdotto } from "../src/analisi.ts";
import { grigliaMese } from "../src/calcoli.ts";
import { convertiFoglio, leggiCsv } from "../src/foglio.ts";
import { idSede, nomi, sediDa } from "../src/sedi.ts";
import { FORMATO, NEGOZI, REPARTI, type Archivio, type Scontrino } from "../src/tipi.ts";

// Indirizzi e numeri inventati.
const sc = (id: string, negozio: string, totale: number, indirizzo?: string, citta?: string, data = "2026-12-05"): Scontrino => ({
  id,
  data,
  negozio,
  totale,
  ...(indirizzo ? { indirizzo } : {}),
  ...(citta ? { citta } : {}),
  pagamenti: [],
  righe: [{ prodotto: "latte", pezzi: 1, quantitaPerPezzo: 1, prezzoUnitario: totale, sconto: 0, pagato: totale }],
  scontiTotale: [],
});

const archivio: Archivio = {
  formato: FORMATO,
  generato: "2026-12-06T10:00:00Z",
  negozi: NEGOZI,
  reparti: REPARTI,
  prodotti: [{ id: "latte", nome: "Latte", reparto: "colazione", tipologia: "Latte", unita: "l" }],
  scontrini: [
    sc("S1", "conad", 1.2, "Via Roma 1", "Paese"),
    sc("S2", "conad", 1.1, "Via Roma 1", "Paese", "2026-12-06"),
    sc("S3", "conad", 1.4, "Viale Mare 5", "Altrove"),
    sc("S4", "lidl", 1.0, "Via Lunga 3", "Paese"),
    sc("S5", "tigre", 1.3, "Corso Italia 2", "Paese"),
    sc("S6", "tigre", 1.35, "Via Nuova 9", "Paese"),
  ],
};

describe("punti vendita", () => {
  it("indirizzo e città distinguono le sedi; senza indirizzo vale la catena", () => {
    expect(idSede({ negozio: "conad", indirizzo: "Via G. di Vittorio, 14", citta: "Giulianova" })).toBe(idSede({ negozio: "conad", indirizzo: "via g. di vittorio 14", citta: "GIULIANOVA" }));
    expect(idSede({ negozio: "conad" })).toBe("conad");
    const ids = sediDa(archivio).map((s) => s.id);
    // Conad ha due sedi (la più frequentata prima), Oasi ed Eurospin restano righe vuote della catena
    expect(ids).toEqual(["conad@via-roma-1-paese", "conad@viale-mare-5-altrove", "lidl@via-lunga-3-paese", "oasi", "tigre@corso-italia-2-paese", "tigre@via-nuova-9-paese", "eurospin"]);
    expect(grigliaMese(archivio, 2026, 12)).toHaveLength(7);
  });

  it("nomi brevi: la città se la catena ha sedi in città diverse, la via se sono nella stessa città", () => {
    const n = nomi(archivio);
    expect(n.breve("conad@via-roma-1-paese")).toBe("Conad Paese");
    expect(n.breve("conad@viale-mare-5-altrove")).toBe("Conad Altrove");
    expect(n.breve("lidl@via-lunga-3-paese")).toBe("Lidl");
    expect(n.breve("tigre@corso-italia-2-paese")).toBe("Tigre Corso Italia 2");
    expect(n.indirizzo("lidl@via-lunga-3-paese")).toBe("Via Lunga 3, Paese");
    expect(n.catena("tigre@via-nuova-9-paese")).toBe("tigre");
  });

  it("i confronti separano le sedi della stessa catena", () => {
    const c = confrontaProdotto(righeAnalisi(archivio), "latte")!;
    expect(c.sedi).toBe(5);
    expect(c.varianti[0]!.sede).toBe("lidl@via-lunga-3-paese");
    expect(c.varianti.find((v) => v.sede === "conad@via-roma-1-paese")!.osservazioni).toHaveLength(2);
  });

  it("il foglio porta indirizzo e città", () => {
    const { archivio: a } = convertiFoglio({
      righe: [],
      prodotti: [],
      scontrini: leggiCsv("ID,Data,Negozio,Totale €,Pagamento,Indirizzo,Città\nS1,05/12/2026,Conad,\"10,00\",Bancomat,Via Roma 1,Paese\n"),
    });
    expect(a.scontrini[0]).toMatchObject({ negozio: "conad", indirizzo: "Via Roma 1", citta: "Paese" });
  });
});
