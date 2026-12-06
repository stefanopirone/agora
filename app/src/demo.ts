import { FORMATO, NEGOZI, REPARTI, type Archivio, type Prodotto, type Riga, type Scontrino, type Unita } from "./tipi.ts";

/**
 * Dati inventati per chi apre l'app senza aver importato nulla: l'app è pubblica,
 * gli scontrini veri restano sul telefono. Sempre uguali (generatore con seme fisso).
 */

function generatore(seme: number) {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** nome, reparto, tipologia, unità, formato, quantità per pezzo (o [min, max] se si pesa), prezzo pieno per unità */
type Voce = [string, string, string, Unita, string, number | [number, number], number];

const CATALOGO: Voce[] = [
  ["Filetto di orata", "pesce", "Filetti di pesce", "kg", "230 g", 0.23, 23.9],
  ["Branzino intero", "pesce", "Branzino intero", "kg", "Sfuso", [0.6, 1.1], 16.9],
  ["Mazzancolle sgusciate", "pesce", "Crostacei", "kg", "180 g", 0.18, 27.7],
  ["Seppia pulita", "pesce", "Molluschi", "kg", "Sfusa", [0.4, 0.8], 20.9],
  ["Petto di pollo", "carne", "Pollame", "kg", "Vaschetta", [0.4, 0.7], 9.9],
  ["Macinato di bovino", "carne", "Macinato", "kg", "Vaschetta", [0.3, 0.5], 12.6],
  ["Braciola di suino", "carne", "Suino", "kg", "Vaschetta", [0.3, 0.6], 9.3],
  ["Fettine di vitello", "carne", "Vitello", "kg", "Vaschetta", [0.3, 0.45], 18],
  ["Banane", "frutta-verdura", "Banane", "kg", "Sfuse", [0.9, 1.4], 1.69],
  ["Mele", "frutta-verdura", "Mele", "kg", "Sfuse", [1.2, 2.2], 1.89],
  ["Arance", "frutta-verdura", "Agrumi", "kg", "Rete 3 kg", 3, 1.43],
  ["Insalata iceberg", "frutta-verdura", "Insalata", "kg", "300 g", 0.3, 6.6],
  ["Carote", "frutta-verdura", "Carote", "kg", "Busta 1 kg", 1, 1.29],
  ["Patate", "frutta-verdura", "Patate", "kg", "Sacchetto 1,5 kg", 1.5, 1.99],
  ["Pecorino stagionato", "banco", "Formaggi stagionati", "kg", "Al banco", [0.2, 0.35], 30.9],
  ["Mozzarella", "banco", "Formaggi freschi", "kg", "125 g", 0.125, 7.9],
  ["Prosciutto cotto", "banco", "Affettati", "kg", "120 g", 0.12, 20.7],
  ["Gnocchi di patate", "banco", "Pasta fresca", "kg", "500 g", 0.5, 3.8],
  ["Latte parzialmente scremato", "colazione", "Latte", "l", "1 l", 1, 1.15],
  ["Yogurt greco 0%", "colazione", "Yogurt greco", "kg", "150 g", 0.15, 6.6],
  ["Biscotti frollini", "colazione", "Biscotti", "kg", "350 g", 0.35, 5.4],
  ["Granola", "colazione", "Granola", "kg", "250 g", 0.25, 19.8],
  ["Pasta di semola", "dispensa", "Pasta secca", "kg", "500 g", 0.5, 1.78],
  ["Farina 00", "dispensa", "Farine", "kg", "1 kg", 1, 1.09],
  ["Passata di pomodoro", "dispensa", "Conserve", "kg", "700 g", 0.7, 1.7],
  ["Olio extravergine", "dispensa", "Olio", "l", "1 l", 1, 8.99],
  ["Acqua naturale", "bevande", "Acqua", "l", "6×1,5 l", 9, 0.42],
  ["Birra chiara", "bevande", "Birra", "l", "66 cl", 0.66, 2.25],
  ["Birra artigianale", "bevande", "Birra", "l", "50 cl", 0.5, 4.98],
  ["Cola zero", "bevande", "Bibite", "l", "1,5 l", 1.5, 1.26],
  ["Carta igienica", "casalinghi", "Carta", "pz", "6 rotoli", 6, 0.66],
  ["Detersivo piatti", "casalinghi", "Detersivi", "l", "1 l", 1, 1.99],
];

/** Indirizzi inventati: Conad in due paesi, per mostrare i punti vendita. */
const SEDI: Record<string, [string, string, number][]> = {
  // indirizzo, città, quanto è più caro questo punto vendita
  conad: [
    ["Via dei Tigli 12", "Pinara", 1],
    ["Piazza Grande 3", "Valfonda", 1.04],
  ],
  lidl: [["Via del Lavoro 8", "Pinara", 1]],
  oasi: [["Viale Adriatico 140", "Pinara", 1]],
  tigre: [["Corso Garibaldi 21", "Pinara", 1]],
  eurospin: [["Via delle Industrie 2", "Valfonda", 1]],
};

/** Quanto è caro un supermercato rispetto alla media. */
const LISTINO: Record<string, number> = { lidl: 0.9, eurospin: 0.87, conad: 1.06, oasi: 1, tigre: 1.04 };

const PESI: [string, number, [number, number]][] = [
  // negozio, probabilità, quanti articoli
  ["lidl", 0.34, [4, 10]],
  ["conad", 0.26, [2, 7]],
  ["oasi", 0.2, [8, 16]],
  ["tigre", 0.12, [2, 5]],
  ["eurospin", 0.08, [3, 8]],
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const tondo = (n: number) => Math.round(n * 100) / 100;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function archivioDemo(oggi = new Date()): Archivio {
  const caso = generatore(20261205);
  const prodotti: Prodotto[] = CATALOGO.map(([nome, reparto, tipologia, unita]) => ({ id: slug(nome), nome, reparto, tipologia, unita }));
  // Ogni supermercato ha il suo prezzo per ogni prodotto, fisso a meno di un piccolo rincaro nel tempo.
  const scarto = new Map<string, number>();
  for (const [n] of PESI) for (const p of prodotti) scarto.set(`${n}|${p.id}`, 0.9 + caso() * 0.2);

  const scontrini: Scontrino[] = [];
  const inizio = new Date(oggi.getFullYear(), oggi.getMonth() - 7, 1);
  let n = 0;
  for (let d = new Date(inizio); d <= oggi; d.setDate(d.getDate() + 1)) {
    const fineSettimana = d.getDay() === 6 || d.getDay() === 0;
    if (caso() > (fineSettimana ? 0.55 : 0.28)) continue;
    const mesiPassati = (d.getFullYear() - inizio.getFullYear()) * 12 + d.getMonth() - inizio.getMonth();
    const rincaro = 1 + mesiPassati * 0.004;
    const quanti = fineSettimana && caso() < 0.35 ? 2 : 1;
    const già = new Set<string>();
    for (let k = 0; k < quanti; k++) {
      let r = caso();
      const [negozio, , [min, max]] = PESI.find(([, p]) => (r -= p) < 0) ?? PESI[0]!;
      if (già.has(negozio)) continue;
      già.add(negozio);
      const [indirizzo, citta, ricarico] = SEDI[negozio]!.length > 1 && caso() < 0.3 ? SEDI[negozio]![1]! : SEDI[negozio]![0]!;
      const presi = new Set<number>();
      const articoli = min + Math.floor(caso() * (max - min + 1));
      const righe: Riga[] = [];
      while (presi.size < articoli) {
        const i = Math.floor(caso() * CATALOGO.length);
        if (presi.has(i)) continue;
        presi.add(i);
        const [, , , , formato, quantita, prezzo] = CATALOGO[i]!;
        const p = prodotti[i]!;
        const sfuso = Array.isArray(quantita);
        const q = sfuso ? Math.round((quantita[0] + caso() * (quantita[1] - quantita[0])) * 1000) / 1000 : quantita;
        const unitario = tondo(prezzo * LISTINO[negozio]! * ricarico * scarto.get(`${negozio}|${p.id}`)! * rincaro * q);
        const pezzi = !sfuso && caso() < 0.25 ? 2 : 1;
        const sconto = caso() < 0.1 ? tondo(unitario * pezzi * 0.3) : 0;
        righe.push({
          prodotto: p.id,
          marcaFormato: formato,
          pezzi,
          quantitaPerPezzo: q,
          prezzoUnitario: unitario,
          sconto,
          pagato: tondo(unitario * pezzi - sconto),
        });
      }
      const totale = tondo(righe.reduce((t, x) => t + x.pagato, 0));
      const buoni = totale > 40 && caso() < 0.4 ? Math.min(64, Math.floor(totale / 8) * 8) : 0;
      scontrini.push({
        id: `D${String(++n).padStart(3, "0")}`,
        data: iso(d),
        ora: `${String(9 + Math.floor(caso() * 10)).padStart(2, "0")}:${String(Math.floor(caso() * 60)).padStart(2, "0")}`,
        negozio,
        indirizzo,
        citta,
        totale,
        pagamenti: [
          ...(buoni ? [{ metodo: "Buoni pasto", importo: buoni, buoniPasto: true }] : []),
          { metodo: "Bancomat", importo: tondo(totale - buoni), buoniPasto: false },
        ],
        righe,
        scontiTotale: [],
      });
    }
  }
  return { formato: FORMATO, generato: oggi.toISOString(), negozi: NEGOZI, reparti: REPARTI, prodotti, scontrini };
}
