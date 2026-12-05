import { describe, expect, it } from "vitest";
import { convertiFoglio, data, leggiCsv, numero, ora, pagamenti } from "../src/foglio.ts";

describe("valori del foglio", () => {
  it("legge i numeri all'italiana e all'inglese", () => {
    expect(numero("2,83")).toBe(2.83);
    expect(numero("1.234,56 €")).toBe(1234.56);
    expect(numero("1234.56")).toBe(1234.56);
    expect(numero("−0,70")).toBe(-0.7);
    expect(numero("-10")).toBe(-10);
    expect(numero("")).toBeNull();
  });

  it("legge date e ore", () => {
    expect(data("05/12/2026")).toBe("2026-12-05");
    expect(data("2026-12-05")).toBe("2026-12-05");
    expect(data("5.1.26")).toBe("2026-01-05");
    expect(ora("13:54:00")).toBe("13:54");
  });

  it("divide i pagamenti e riconosce i buoni pasto", () => {
    expect(pagamenti("Bancomat", 31.4)).toEqual([{ metodo: "Bancomat", importo: 31.4, buoniPasto: false }]);
    expect(pagamenti("Mastercard 72,50 + buoni pasto 48,00", 120.5)).toEqual([
      { metodo: "Mastercard", importo: 72.5, buoniPasto: false },
      { metodo: "buoni pasto", importo: 48, buoniPasto: true },
    ]);
    expect(pagamenti("buoni pasto 48,00 + Bancomat", 67.3)[1]).toEqual({ metodo: "Bancomat", importo: 19.3, buoniPasto: false });
  });
});

describe("CSV", () => {
  it("legge virgolette, virgole nei campi e punto e virgola", () => {
    const t = leggiCsv('Prodotto;Marca e formato;Pagato €\r\nBanane;"Sfuse, 1,125 kg";1,90\r\n');
    expect(t).toEqual([{ Prodotto: "Banane", "Marca e formato": "Sfuse, 1,125 kg", "Pagato €": "1,90" }]);
  });
});

describe("dal foglio all'archivio", () => {
  const scontrini = leggiCsv(
    [
      "ID,Data,Negozio,Totale €,Somma righe €,Pagamento,Nel kakebo,Risparmio €,N. articoli,Ora,Punto vendita,Documento n.",
      "S003,05/12/2026,Oasi,\"120,50\",\"120,50\",\"Mastercard 72,50 + buoni pasto 48,00\",FALSE,\"9,80\",30,10:15,Oasi,'1234-0001",
    ].join("\n"),
  );
  const prodotti = leggiCsv(["Prodotto,Unità,Reparto,Tipologia", "Arance bionde,kg,Frutta e verdura,Agrumi", "Carta igienica,pz,Casalinghi,Carta"].join("\n"));
  const righe = leggiCsv(
    [
      "Data,Negozio,Prodotto,Marca e formato,Pagato €,Categoria,Pezzi,Quantità per pezzo,Unità,Prezzo unitario €,Sconto €,Voce sullo scontrino,Scontrino,Note",
      '05/12/2026,Oasi,Arance bionde,Rete 3 kg,"2,99",Frutta,1,3,kg,"4,29","1,30",ARANCE BIONDE 8/9 KG.3,S003,',
      '05/12/2026,Oasi,Carta igienica,6 rotoli,"5,85",Casa e igiene,1,6,pz,"5,85",,C.IG.REGINA CAMOMILLA X6,S003,',
      '05/12/2026,Oasi,Mazzancolle,180 g,"121,66",Pesce,1,"0,18",kg,"121,66",,MAZZANCOLLE,S003,',
      "05/12/2026,Oasi,Buono sconto cliente,,-10,Sconti sul totale,,,,,,Buono sconto cliente,S003,",
    ].join("\n"),
  );

  it("unisce le tre schede, separa gli sconti sul totale e controlla le somme", () => {
    const { archivio, avvisi } = convertiFoglio({ righe, prodotti, scontrini }, "2026-12-05T18:00:00Z");
    const s = archivio.scontrini[0]!;
    expect(s).toMatchObject({ id: "S003", data: "2026-12-05", ora: "10:15", negozio: "oasi", totale: 120.5, risparmio: 9.8, articoli: 30, nelKakebo: false, documento: "1234-0001" });
    expect(s.righe).toHaveLength(3);
    expect(s.righe[0]).toMatchObject({ prodotto: "arance-bionde", pezzi: 1, quantitaPerPezzo: 3, prezzoUnitario: 4.29, sconto: 1.3, pagato: 2.99 });
    expect(s.scontiTotale).toEqual([{ descrizione: "Buono sconto cliente", importo: -10 }]);
    expect(archivio.prodotti.find((p) => p.id === "arance-bionde")).toEqual({ id: "arance-bionde", nome: "Arance bionde", reparto: "frutta-verdura", tipologia: "Agrumi", unita: "kg" });
    // Le mazzancolle non sono nell'anagrafica: si aggiungono, con un avviso. Le somme tornano.
    expect(avvisi).toEqual([expect.stringContaining('"Mazzancolle"')]);
  });

  it("segnala uno scontrino che non torna", () => {
    const { avvisi } = convertiFoglio({ righe: righe.slice(0, 2), prodotti, scontrini });
    expect(avvisi.some((a) => a.includes("le righe fanno"))).toBe(true);
  });
});
