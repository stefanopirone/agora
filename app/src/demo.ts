import { FORMATO, NEGOZI, REPARTI, type Archivio, type Scontrino } from "./tipi.ts";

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

const PESI: [string, number, number][] = [
  // negozio, probabilità, spesa tipica in euro
  ["lidl", 0.34, 45],
  ["conad", 0.26, 30],
  ["oasi", 0.2, 70],
  ["tigre", 0.12, 20],
  ["eurospin", 0.08, 35],
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function archivioDemo(oggi = new Date()): Archivio {
  const caso = generatore(20261205);
  const scontrini: Scontrino[] = [];
  const inizio = new Date(oggi.getFullYear(), oggi.getMonth() - 7, 1);
  let n = 0;
  for (let d = new Date(inizio); d <= oggi; d.setDate(d.getDate() + 1)) {
    const fineSettimana = d.getDay() === 6 || d.getDay() === 0;
    if (caso() > (fineSettimana ? 0.55 : 0.28)) continue;
    // Il sabato capita di fare il giro di due supermercati.
    const quanti = fineSettimana && caso() < 0.35 ? 2 : 1;
    const già = new Set<string>();
    for (let k = 0; k < quanti; k++) {
      let r = caso();
      const scelta = PESI.find(([, p]) => (r -= p) < 0) ?? PESI[0]!;
      if (già.has(scelta[0])) continue;
      già.add(scelta[0]);
      const totale = Math.round(scelta[2] * (0.35 + caso() * 1.6) * 100) / 100;
      const buoni = totale > 40 && caso() < 0.4 ? Math.min(64, Math.floor(totale / 8) * 8) : 0;
      scontrini.push({
        id: `D${String(++n).padStart(3, "0")}`,
        data: iso(d),
        ora: `${String(9 + Math.floor(caso() * 10)).padStart(2, "0")}:${String(Math.floor(caso() * 60)).padStart(2, "0")}`,
        negozio: scelta[0],
        totale,
        pagamenti: [
          ...(buoni ? [{ metodo: "Buoni pasto", importo: buoni, buoniPasto: true }] : []),
          { metodo: "Bancomat", importo: Math.round((totale - buoni) * 100) / 100, buoniPasto: false },
        ],
        righe: [],
        scontiTotale: [],
      });
    }
  }
  return { formato: FORMATO, generato: oggi.toISOString(), negozi: NEGOZI, reparti: REPARTI, prodotti: [], scontrini };
}
