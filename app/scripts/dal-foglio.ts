/**
 * Dal foglio dati al file da importare nell'app.
 *
 *   npm run dal-foglio -- <cartella con Righe.csv, Prodotti.csv, Scontrini.csv> [agora.json]
 *
 * I tre CSV sono le schede del foglio scaricate una per una. Il file prodotto contiene i dati veri:
 * non va messo nel repo (è pubblico), si importa nell'app dal telefono.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { convertiFoglio, leggiCsv } from "../src/foglio.ts";

const [cartella, uscita = "agora.json"] = process.argv.slice(2);
if (!cartella) {
  console.error("Uso: npm run dal-foglio -- <cartella con Righe.csv, Prodotti.csv, Scontrini.csv> [agora.json]");
  process.exit(2);
}

const leggi = (nome: string) => leggiCsv(readFileSync(join(cartella, `${nome}.csv`), "utf8"));
const { archivio, avvisi } = convertiFoglio({ righe: leggi("Righe"), prodotti: leggi("Prodotti"), scontrini: leggi("Scontrini") });

writeFileSync(uscita, JSON.stringify(archivio, null, 2) + "\n");

const righe = archivio.scontrini.reduce((a, s) => a + s.righe.length, 0);
console.log(`${uscita}: ${archivio.scontrini.length} scontrini, ${righe} righe, ${archivio.prodotti.length} prodotti.`);
for (const s of archivio.scontrini) console.log(`  ${s.id}  ${s.data}  ${s.negozio.padEnd(9)} ${s.totale.toFixed(2).padStart(8)} €`);
if (avvisi.length) {
  console.log("\nDa guardare:");
  for (const a of avvisi) console.log(`  - ${a}`);
}
