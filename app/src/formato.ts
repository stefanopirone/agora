const euroFmt = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

export const euro = (n: number) => euroFmt.format(n);

export const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export const MESI_INIZIALI = ["G", "F", "M", "A", "M", "G", "L", "A", "S", "O", "N", "D"];
const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];

export const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2026-12-05" → "sab 5 dicembre" */
export function giornoEsteso(iso: string): string {
  const [a, m, g] = iso.split("-").map(Number) as [number, number, number];
  const d = new Date(a, m - 1, g);
  return `${GIORNI[d.getDay()]} ${g} ${MESI[m - 1]}`;
}

/** Sabato o domenica, per segnare le colonne del fine settimana. */
export function èFineSettimana(anno: number, mese: number, giorno: number): boolean {
  const g = new Date(anno, mese - 1, giorno).getDay();
  return g === 0 || g === 6;
}

/** "spesa" / "spese" */
export const spese = (n: number) => `${n} ${n === 1 ? "spesa" : "spese"}`;
