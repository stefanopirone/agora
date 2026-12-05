import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { dimentica, leggiSalvato, salva } from "./archivio.ts";
import { grigliaAnno, grigliaMese, periodoIniziale, riepiloga, spostaMese, type RigaGriglia } from "./calcoli.ts";
import { archivioDemo } from "./demo.ts";
import { euro, giornoEsteso, maiuscola, MESI, spese } from "./formato.ts";
import { Griglia, type Selezione, type Vista } from "./griglia.tsx";
import { FileNonValido, leggiArchivio } from "./importa.ts";
import type { Archivio, Scontrino } from "./tipi.ts";

const LINK_FORMATO = "https://github.com/stefanopirone/agora/blob/main/FORMATO.md";

export function App() {
  const [archivio, setArchivio] = useState<Archivio | null>(null);
  const [demo, setDemo] = useState(false);
  const [vista, setVista] = useState<Vista>("mese");
  const [periodo, setPeriodo] = useState({ anno: 0, mese: 0 });
  const [verso, setVerso] = useState(0);
  const [selezione, setSelezione] = useState<Selezione | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const usa = (a: Archivio, èDemo: boolean) => {
    setArchivio(a);
    setDemo(èDemo);
    setPeriodo(periodoIniziale(a));
    setSelezione(null);
    setVerso(0);
  };

  useEffect(() => {
    leggiSalvato()
      .then((a) => usa(a ?? archivioDemo(), !a))
      .catch(() => usa(archivioDemo(), true));
  }, []);

  const righe: RigaGriglia[] = useMemo(() => {
    if (!archivio) return [];
    return vista === "mese" ? grigliaMese(archivio, periodo.anno, periodo.mese) : grigliaAnno(archivio, periodo.anno);
  }, [archivio, vista, periodo]);
  const riepilogo = useMemo(() => riepiloga(righe), [righe]);

  if (!archivio) return <main class="app" />;

  const sposta = (di: number) => {
    setVerso(di);
    setSelezione(null);
    setPeriodo((p) => (vista === "mese" ? spostaMese(p.anno, p.mese, di) : { ...p, anno: p.anno + di }));
  };

  const importa = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = "";
    if (!f) return;
    try {
      const a = leggiArchivio(await f.text());
      await salva(a);
      setErrore(null);
      usa(a, false);
    } catch (err) {
      setErrore(err instanceof FileNonValido ? err.message : "Non sono riuscito a leggere il file.");
    }
  };

  const togli = async () => {
    if (!confirm("Tolgo i tuoi dati da questo telefono? Il foglio e il file restano dove sono.")) return;
    await dimentica();
    usa(archivioDemo(), true);
  };

  const titolo = vista === "mese" ? `${maiuscola(MESI[periodo.mese - 1]!)} ${periodo.anno}` : String(periodo.anno);
  const scelti = selezione ? (righe.find((r) => r.negozio.id === selezione.negozio)?.celle[selezione.indice]?.scontrini ?? []) : [];
  const scontriniPeriodo = righe
    .flatMap((r) => r.celle.flatMap((c) => c.scontrini))
    .sort((a, b) => (b.data + (b.ora ?? "")).localeCompare(a.data + (a.ora ?? "")));
  const nomeNegozio = (id: string) => archivio.negozi.find((n) => n.id === id)?.nome ?? id;

  return (
    <main class="app">
      <header class="testata">
        <div>
          <h1>Agorà</h1>
          <p class="sotto">{demo ? "Dati di esempio" : `I tuoi dati · ${archivio.scontrini.length} scontrini`}</p>
        </div>
        <button type="button" class="bottone" onClick={() => file.current?.click()}>
          Importa
        </button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={importa} />
      </header>

      {demo && (
        <p class="avviso">
          Questi scontrini sono inventati. Importa il tuo <code>agora.json</code> per vedere i tuoi: resta solo su questo telefono.
        </p>
      )}
      {errore && (
        <p class="avviso errore" role="alert">
          {errore}
        </p>
      )}

      <section class="carta">
        <div class="comandi">
          <div class="segmenti" role="tablist">
            {(["mese", "anno"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={vista === v}
                class={vista === v ? "attivo" : ""}
                onClick={() => {
                  setVista(v);
                  setSelezione(null);
                  setVerso(0);
                }}
              >
                {v === "mese" ? "Mese" : "Anno"}
              </button>
            ))}
          </div>
          <div class="periodo">
            <button type="button" aria-label="Periodo precedente" onClick={() => sposta(-1)}>
              ‹
            </button>
            <strong>{titolo}</strong>
            <button type="button" aria-label="Periodo successivo" onClick={() => sposta(1)}>
              ›
            </button>
          </div>
        </div>

        <Griglia
          vista={vista}
          anno={periodo.anno}
          mese={periodo.mese}
          righe={righe}
          selezione={selezione}
          verso={verso}
          onSeleziona={setSelezione}
          onSposta={sposta}
        />

        {selezione && scelti.length > 0 && (
          <div class="dettaglio">
            <h3>
              {nomeNegozio(selezione.negozio)} ·{" "}
              {vista === "mese" ? giornoEsteso(scelti[0]!.data) : `${MESI[selezione.indice]} ${periodo.anno}`}
            </h3>
            <ElencoScontrini scontrini={scelti} nomeNegozio={nomeNegozio} />
          </div>
        )}
      </section>

      <section class="carta">
        <h2>{titolo}</h2>
        {riepilogo.spese === 0 ? (
          <p class="vuoto">Nessuna spesa in questo periodo.</p>
        ) : (
          <>
            <p class="cifra">
              {euro(riepilogo.totale)} <span>in {spese(riepilogo.spese)}</span>
            </p>
            {riepilogo.buoniPasto > 0 && <p class="nota">di cui {euro(riepilogo.buoniPasto)} in buoni pasto</p>}
            <ul class="barre">
              {riepilogo.perNegozio.map((x) => (
                <li key={x.negozio.id} style={{ "--c": `var(--n-${x.negozio.id}, var(--n-altro))` }}>
                  <span class="nome">{x.negozio.nome}</span>
                  <span class="barra">
                    <i style={{ width: `${(x.totale / riepilogo.totale) * 100}%` }} />
                  </span>
                  <span class="importo">{euro(x.totale)}</span>
                  <span class="conto">{spese(x.spese)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {vista === "mese" && scontriniPeriodo.length > 0 && (
        <section class="carta">
          <h2>Scontrini</h2>
          <ElencoScontrini scontrini={scontriniPeriodo} nomeNegozio={nomeNegozio} conData />
        </section>
      )}

      {vista === "anno" && riepilogo.spese > 0 && (
        <section class="carta">
          <h2>Mese per mese</h2>
          <ElencoMesi
            righe={righe}
            onApri={(m) => {
              setVista("mese");
              setVerso(0);
              setSelezione(null);
              setPeriodo((p) => ({ anno: p.anno, mese: m }));
            }}
          />
        </section>
      )}

      <footer class="piede">
        {!demo && (
          <p>
            File generato il {new Date(archivio.generato).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" })}.{" "}
            <button type="button" class="link" onClick={togli}>
              Togli i miei dati
            </button>
          </p>
        )}
        <p>
          <a href={LINK_FORMATO} target="_blank" rel="noreferrer">
            Il formato del file
          </a>
        </p>
      </footer>
    </main>
  );
}

function ElencoScontrini({ scontrini, nomeNegozio, conData }: { scontrini: Scontrino[]; nomeNegozio: (id: string) => string; conData?: boolean }) {
  return (
    <ul class="scontrini">
      {scontrini.map((s) => {
        const buoni = s.pagamenti.filter((p) => p.buoniPasto).reduce((a, p) => a + p.importo, 0);
        return (
          <li key={s.id} style={{ "--c": `var(--n-${s.negozio}, var(--n-altro))` }}>
            <span class="pallino" />
            <span class="chi">
              <strong>{nomeNegozio(s.negozio)}</strong>
              <small>
                {conData ? `${giornoEsteso(s.data)}${s.ora ? `, ${s.ora}` : ""}` : (s.ora ?? "")}
                {s.righe.length ? ` · ${s.righe.length} righe` : ""}
              </small>
            </span>
            <span class="quanto">
              <strong>{euro(s.totale)}</strong>
              <small>{buoni ? `${euro(buoni)} buoni pasto` : (s.pagamenti[0]?.metodo ?? "")}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Vista annuale: un mese per riga, con la spesa divisa per supermercato. Toccando un mese si apre. */
function ElencoMesi({ righe, onApri }: { righe: RigaGriglia[]; onApri: (mese: number) => void }) {
  const mesi = MESI.map((nome, i) => {
    const parti = righe.map((r) => ({ id: r.negozio.id, importo: r.celle[i]?.importo ?? 0, spese: r.celle[i]?.scontrini.length ?? 0 }));
    return { nome, mese: i + 1, parti, totale: parti.reduce((a, p) => a + p.importo, 0), spese: parti.reduce((a, p) => a + p.spese, 0) };
  });
  const massimo = Math.max(...mesi.map((m) => m.totale), 1);
  return (
    <ul class="mesi">
      {mesi
        .filter((m) => m.spese > 0)
        .reverse()
        .map((m) => (
          <li key={m.mese}>
            <button type="button" onClick={() => onApri(m.mese)}>
              <span>
                {maiuscola(m.nome)}
                <small>{spese(m.spese)}</small>
              </span>
              <span class="pila" style={{ width: `${(m.totale / massimo) * 100}%` }}>
                {m.parti
                  .filter((p) => p.importo > 0)
                  .map((p) => (
                    <i key={p.id} style={{ width: `${(p.importo / m.totale) * 100}%`, "--c": `var(--n-${p.id}, var(--n-altro))` }} />
                  ))}
              </span>
              <span class="importo">{euro(m.totale)}</span>
            </button>
          </li>
        ))}
    </ul>
  );
}
