import { describe, expect, it } from "vitest";
import { leggiLink, trovaScontrino } from "../src/link.ts";
import { FORMATO, NEGOZI, REPARTI, type Archivio, type Scontrino } from "../src/tipi.ts";

// Importi inventati.
const sc = (id: string, negozio: string, totale: number, pagamenti: [number, boolean][], data = "2026-12-05"): Scontrino => ({
  id,
  data,
  negozio,
  totale,
  pagamenti: pagamenti.map(([importo, buoniPasto]) => ({ metodo: buoniPasto ? "buoni pasto" : "Bancomat", importo, buoniPasto })),
  righe: [],
  scontiTotale: [],
});

const archivio: Archivio = {
  formato: FORMATO,
  generato: "2026-12-06T10:00:00Z",
  negozi: NEGOZI,
  reparti: REPARTI,
  prodotti: [],
  scontrini: [
    sc("S1", "oasi", 100, [[60, false], [40, true]]),
    sc("S2", "oasi", 12.5, [[12.5, false]]),
    sc("S3", "conad", 30, [[30, false]]),
    sc("S4", "lidl", 20, [[20, false]], "2026-12-07"),
  ],
};

describe("leggiLink", () => {
  it("legge data, negozio e importo", () => {
    expect(leggiLink("#spesa?data=2026-12-05&negozio=Oasi&importo=-60")).toEqual({ data: "2026-12-05", negozio: "oasi", importo: 60 });
  });
  it("il negozio si scrive come l'id della catena, anche con spazi o maiuscole", () => {
    expect(leggiLink("#spesa?data=2026-12-05&negozio=Conad%20City")?.negozio).toBe("conad-city");
  });
  it("l'importo è facoltativo", () => {
    expect(leggiLink("#spesa?data=2026-12-05&negozio=conad")).toEqual({ data: "2026-12-05", negozio: "conad", importo: null });
  });
  it("ignora gli altri link", () => {
    expect(leggiLink("")).toBeNull();
    expect(leggiLink("#altro")).toBeNull();
    expect(leggiLink("#spesa?data=05/12/2026&negozio=oasi")).toBeNull();
    expect(leggiLink("#spesa?data=2026-12-05")).toBeNull();
  });
});

describe("trovaScontrino", () => {
  const r = (data: string, negozio: string, importo: number | null) => ({ data, negozio, importo });
  it("sceglie per totale o per parte pagata", () => {
    expect(trovaScontrino(archivio, r("2026-12-05", "oasi", 60))).toBe("S1");
    expect(trovaScontrino(archivio, r("2026-12-05", "oasi", 40))).toBe("S1");
    expect(trovaScontrino(archivio, r("2026-12-05", "oasi", 100))).toBe("S1");
    expect(trovaScontrino(archivio, r("2026-12-05", "oasi", 12.5))).toBe("S2");
  });
  it("con un solo scontrino quel giorno basta la catena", () => {
    expect(trovaScontrino(archivio, r("2026-12-05", "conad", 99))).toBe("S3");
    expect(trovaScontrino(archivio, r("2026-12-07", "lidl", null))).toBe("S4");
  });
  it("non tira a indovinare", () => {
    expect(trovaScontrino(archivio, r("2026-12-05", "oasi", 7))).toBeNull();
    expect(trovaScontrino(archivio, r("2026-12-05", "oasi", null))).toBeNull();
    expect(trovaScontrino(archivio, r("2026-12-06", "oasi", 60))).toBeNull();
  });
});
