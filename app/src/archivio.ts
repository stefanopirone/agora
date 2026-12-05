import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Archivio } from "./tipi.ts";

/**
 * I dati veri stanno solo sul telefono (IndexedDB): l'app è pubblica, gli scontrini no.
 * Si salva un archivio intero alla volta; importarne uno nuovo sostituisce il precedente.
 */

interface AgoraDB extends DBSchema {
  archivio: { key: string; value: Archivio };
}

const CHIAVE = "corrente";
let db: Promise<IDBPDatabase<AgoraDB>> | undefined;

function apri(): Promise<IDBPDatabase<AgoraDB>> {
  db ??= openDB<AgoraDB>("agora", 1, {
    upgrade(d) {
      d.createObjectStore("archivio");
    },
  });
  return db;
}

export async function leggiSalvato(): Promise<Archivio | undefined> {
  return (await apri()).get("archivio", CHIAVE);
}

export async function salva(a: Archivio): Promise<void> {
  await (await apri()).put("archivio", a, CHIAVE);
}

export async function dimentica(): Promise<void> {
  await (await apri()).delete("archivio", CHIAVE);
}

/** Solo per i test. */
export async function chiudiPerTest() {
  (await db)?.close();
  db = undefined;
}
