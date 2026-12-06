import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { righeAnalisi } from "./analisi.ts";
import { dimentica, leggiSalvato, salva } from "./archivio.ts";
import { grigliaAnno, grigliaMese, periodoIniziale, riepiloga, spostaMese, type RigaGriglia } from "./calcoli.ts";
import { Confronti, type Modo } from "./confronti.tsx";
import { archivioDemo } from "./demo.ts";
import { euro, giornoEsteso, maiuscola, MESI, spese } from "./formato.ts";
import { coloreNegozio } from "./grafici.tsx";
import { Griglia, type Selezione, type Vista } from "./griglia.tsx";
import { FileNonValido, leggiArchivio } from "./importa.ts";
import { Reparti } from "./reparti.tsx";
import { leggiLink, trovaScontrino, type Richiesta } from "./link.ts";
import { DettaglioScontrino } from "./scontrino.tsx";
import { idSede, nomi as nomiDa, type Nomi } from "./sedi.ts";
import type { Archivio, Scontrino } from "./tipi.ts";

const LINK_FORMATO = "https://github.com/stefanopirone/agora/blob/main/FORMATO.md";
const LINK_KAKEBO = "https://claude.ai/artifact/T19GuYGYXWCihKVfYHkibv";

type Sezione = "calendario" | "reparti" | "confronti";

/** Dove si è nell'app: va nella history, così il tasto indietro del telefono torna al passo prima. */
interface Pagina {
  sezione: Sezione;
  reparto: string | null;
  prodotto: string | null;
  tipologia: string | null;
  /** Scontrino aperto nel dettaglio */
  scontrino: string | null;
  modo: Modo;
}

const INIZIO: Pagina = { sezione: "calendario", reparto: null, prodotto: null, tipologia: null, scontrino: null, modo: "prodotti" };

export function App() {
  const [archivio, setArchivio] = useState<Archivio | null>(null);
  const [demo, setDemo] = useState(false);
  const [pagina, setPagina] = useState<Pagina>(INIZIO);
  const [vista, setVista] = useState<Vista>("mese");
  const [periodo, setPeriodo] = useState({ anno: 0, mese: 0 });
  const [verso, setVerso] = useState(0);
  const [selezione, setSelezione] = useState<Selezione | null>(null);
  const [sede, setSede] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  /** I dati importati su questo telefono, per i link del kakebo che arrivano con l'app già aperta */
  const salvato = useRef<Archivio | null>(null);

  const usa = (a: Archivio, èDemo: boolean) => {
    setArchivio(a);
    setDemo(èDemo);
    setPeriodo(periodoIniziale(a));
    setSelezione(null);
    setVerso(0);
  };

  /** Apre il dettaglio dello scontrino che chiede un link del kakebo (#spesa?data=…&negozio=…&importo=…). */
  const apriDaLink = (a: Archivio, r: Richiesta) => {
    const id = trovaScontrino(a, r);
    if (!id) {
      setErrore(`Non trovo lo scontrino di ${a.negozi.find((n) => n.id === r.negozio)?.nome ?? r.negozio} del ${giornoEsteso(r.data)} nei dati di questo telefono: importa il file aggiornato.`);
      return;
    }
    setErrore(null);
    setPeriodo({ anno: Number(r.data.slice(0, 4)), mese: Number(r.data.slice(5, 7)) });
    const nuova = { ...INIZIO, scontrino: id };
    history.pushState(nuova, "");
    setPagina(nuova);
  };

  useEffect(() => {
    /** Se l'indirizzo porta un link del kakebo, lo toglie dall'indirizzo e apre lo scontrino. */
    const segui = (a: Archivio | null) => {
      const r = leggiLink(location.hash);
      if (!r) return;
      history.replaceState(INIZIO, "", location.pathname + location.search);
      setPagina(INIZIO);
      if (a) apriDaLink(a, r);
      else setErrore("Per aprire lo scontrino dal kakebo importa prima i tuoi dati su questo telefono.");
    };
    const richiesta = leggiLink(location.hash);
    history.replaceState(INIZIO, "", richiesta ? location.pathname + location.search + location.hash : undefined);
    leggiSalvato()
      .then((a) => {
        salvato.current = a ?? null;
        usa(a ?? archivioDemo(), !a);
        segui(a ?? null);
      })
      .catch(() => {
        usa(archivioDemo(), true);
        segui(null);
      });
    const cambio = () => segui(salvato.current);
    addEventListener("hashchange", cambio);
    const torna = (e: PopStateEvent) => setPagina((e.state as Pagina | null) ?? INIZIO);
    addEventListener("popstate", torna);
    return () => {
      removeEventListener("popstate", torna);
      removeEventListener("hashchange", cambio);
    };
  }, []);

  const vai = (modifiche: Partial<Pagina>) => {
    const nuova = { ...pagina, ...modifiche };
    history.pushState(nuova, "");
    setPagina(nuova);
    scrollTo({ top: 0 });
  };
  const indietro = () => history.back();

  const righeGriglia: RigaGriglia[] = useMemo(() => {
    if (!archivio) return [];
    return vista === "mese" ? grigliaMese(archivio, periodo.anno, periodo.mese) : grigliaAnno(archivio, periodo.anno);
  }, [archivio, vista, periodo]);
  const riepilogo = useMemo(() => riepiloga(righeGriglia), [righeGriglia]);
  const analisi = useMemo(() => (archivio ? righeAnalisi(archivio) : []), [archivio]);
  const nomi = useMemo(() => (archivio ? nomiDa(archivio) : null), [archivio]);

  if (!archivio || !nomi) return <main class="app" />;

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
      salvato.current = a;
      setErrore(null);
      usa(a, false);
    } catch (err) {
      setErrore(err instanceof FileNonValido ? err.message : "Non sono riuscito a leggere il file.");
    }
  };

  const togli = async () => {
    if (!confirm("Tolgo i tuoi dati da questo telefono? Il foglio e il file restano dove sono.")) return;
    await dimentica();
    salvato.current = null;
    usa(archivioDemo(), true);
  };

  const titolo = vista === "mese" ? `${maiuscola(MESI[periodo.mese - 1]!)} ${periodo.anno}` : String(periodo.anno);
  const p = { vista, anno: periodo.anno, mese: periodo.mese };

  const comandi = (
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
  );

  return (
    <main class="app">
      <header class="testata">
        <div>
          <h1>Agorà</h1>
          <p class="sotto">{demo ? "Dati di esempio" : `I tuoi dati · ${archivio.scontrini.length} scontrini`}</p>
          {!demo && (
            <p class="sotto">
              <a href={LINK_KAKEBO} target="_blank" rel="noopener">
                Kakebo ↗
              </a>
            </p>
          )}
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

      {pagina.sezione === "calendario" && pagina.scontrino && (
        <DettaglioScontrino
          archivio={archivio}
          scontrino={archivio.scontrini.find((s) => s.id === pagina.scontrino) ?? archivio.scontrini[0]!}
          righe={analisi.filter((r) => r.scontrino.id === pagina.scontrino)}
          nomi={nomi}
          onProdotto={(id) => vai({ sezione: "confronti", prodotto: id, tipologia: null, scontrino: null })}
          onIndietro={indietro}
        />
      )}

      {pagina.sezione === "calendario" && !pagina.scontrino && (
        <>
          <section class="carta">
            {comandi}
            <Griglia
              vista={vista}
              anno={periodo.anno}
              mese={periodo.mese}
              righe={righeGriglia}
              selezione={selezione}
              verso={verso}
              onSeleziona={setSelezione}
              onSposta={sposta}
              luogo={nomi.luogo}
            />
            {selezione && <DettaglioCella righe={righeGriglia} selezione={selezione} vista={vista} anno={periodo.anno} nomi={nomi} onApri={(id) => vai({ scontrino: id })} />}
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
                  {riepilogo.perSede.map((x) => (
                    <li key={x.sede.id} style={{ "--c": coloreNegozio(x.sede.negozio) }}>
                      <div class="riga-barra">
                        <span class="nome">{nomi.breve(x.sede.id)}</span>
                        <span class="barra">
                          <i style={{ width: `${(x.totale / riepilogo.totale) * 100}%` }} />
                        </span>
                        <span class="importo">{euro(x.totale)}</span>
                        <span class="conto">{[spese(x.spese), nomi.indirizzo(x.sede.id)].filter(Boolean).join(" · ")}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {vista === "mese" && riepilogo.spese > 0 && (
            <section class="carta">
              <h2>Scontrini</h2>
              <ElencoScontrini
                scontrini={righeGriglia.flatMap((r) => r.celle.flatMap((c) => c.scontrini)).sort((a, b) => (b.data + (b.ora ?? "")).localeCompare(a.data + (a.ora ?? "")))}
                nomi={nomi}
                onApri={(id) => vai({ scontrino: id })}
                conData
              />
            </section>
          )}

          {vista === "anno" && riepilogo.spese > 0 && (
            <section class="carta">
              <h2>Mese per mese</h2>
              <ElencoMesi
                righe={righeGriglia}
                onApri={(m) => {
                  setVista("mese");
                  setVerso(0);
                  setSelezione(null);
                  setPeriodo((x) => ({ anno: x.anno, mese: m }));
                }}
              />
            </section>
          )}
        </>
      )}

      {pagina.sezione === "reparti" && (
        <>
          <section class="carta sottile">{comandi}</section>
          <Reparti
            archivio={archivio}
            righe={analisi}
            nomi={nomi}
            periodo={p}
            sede={sede}
            onSede={setSede}
            reparto={pagina.reparto}
            onReparto={(id) => vai({ reparto: id })}
            onProdotto={(id) => vai({ sezione: "confronti", prodotto: id, tipologia: null })}
            onTipologia={(nome) => vai({ sezione: "confronti", tipologia: nome, prodotto: null })}
            onIndietro={indietro}
          />
        </>
      )}

      {pagina.sezione === "confronti" && (
        <Confronti
          archivio={archivio}
          righe={analisi}
          nomi={nomi}
          modo={pagina.modo}
          onModo={(m) => {
            const nuova = { ...pagina, modo: m };
            history.replaceState(nuova, "");
            setPagina(nuova);
          }}
          prodotto={pagina.prodotto}
          tipologia={pagina.tipologia}
          onProdotto={(id) => vai({ prodotto: id, tipologia: null })}
          onTipologia={(nome) => vai({ tipologia: nome, prodotto: null })}
          onIndietro={indietro}
        />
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

      <nav class="schede" aria-label="Sezioni">
        {(
          [
            ["calendario", "Calendario", "M4 5h16v15H4zM4 9h16M9 3v4M15 3v4"],
            ["reparti", "Reparti", "M5 20V11M12 20V5M19 20v-6M3 20h18"],
            ["confronti", "Confronti", "M8 4v16M16 4v16M4 9h8M12 15h8"],
          ] as const
        ).map(([id, nome, icona]) => (
          <button
            key={id}
            type="button"
            class={pagina.sezione === id ? "attivo" : ""}
            aria-current={pagina.sezione === id ? "page" : undefined}
            onClick={() => vai({ ...INIZIO, sezione: id, modo: pagina.modo })}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={icona} />
            </svg>
            {nome}
          </button>
        ))}
      </nav>
    </main>
  );
}

function DettaglioCella({ righe, selezione, vista, anno, nomi, onApri }: { righe: RigaGriglia[]; selezione: Selezione; vista: Vista; anno: number; nomi: Nomi; onApri: (id: string) => void }) {
  const scelti = righe.find((r) => r.sede.id === selezione.sede)?.celle[selezione.indice]?.scontrini ?? [];
  if (!scelti.length) return null;
  return (
    <div class="dettaglio">
      <h3>
        {nomi.breve(selezione.sede)} · {vista === "mese" ? giornoEsteso(scelti[0]!.data) : `${MESI[selezione.indice]} ${anno}`}
      </h3>
      <ElencoScontrini scontrini={scelti} nomi={nomi} onApri={onApri} />
    </div>
  );
}

/** Elenco di spese; toccandone una si apre il dettaglio dello scontrino. */
function ElencoScontrini({ scontrini, nomi, conData, onApri }: { scontrini: Scontrino[]; nomi: Nomi; conData?: boolean; onApri: (id: string) => void }) {
  return (
    <ul class="scontrini">
      {scontrini.map((s) => {
        const buoni = s.pagamenti.filter((p) => p.buoniPasto).reduce((a, p) => a + p.importo, 0);
        return (
          <li key={s.id} style={{ "--c": coloreNegozio(s.negozio) }}>
            <button type="button" onClick={() => onApri(s.id)} aria-label={`Dettaglio dello scontrino di ${nomi.breve(idSede(s))}, ${giornoEsteso(s.data)}, ${euro(s.totale)}`}>
            <span class="pallino" />
            <span class="chi">
              <strong>{nomi.breve(idSede(s))}</strong>
              <small>
                {conData ? `${giornoEsteso(s.data)}${s.ora ? `, ${s.ora}` : ""}` : (s.ora ?? "")}
                {s.righe.length ? ` · ${s.righe.length} righe` : ""}
              </small>
              {nomi.indirizzo(idSede(s)) && <small>{nomi.indirizzo(idSede(s))}</small>}
            </span>
            <span class="quanto">
              <strong>{euro(s.totale)}</strong>
              <small>{buoni ? `${euro(buoni)} buoni pasto` : (s.pagamenti[0]?.metodo ?? "")}</small>
            </span>
            <span class="freccia">›</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Vista annuale: un mese per riga, con la spesa divisa per supermercato. Toccando un mese si apre. */
function ElencoMesi({ righe, onApri }: { righe: RigaGriglia[]; onApri: (mese: number) => void }) {
  const mesi = MESI.map((nome, i) => {
    const parti = righe.map((r) => ({ id: r.sede.id, catena: r.sede.negozio, importo: r.celle[i]?.importo ?? 0, spese: r.celle[i]?.scontrini.length ?? 0 }));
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
                    <i key={p.id} style={{ width: `${(p.importo / m.totale) * 100}%`, "--c": coloreNegozio(p.catena) }} />
                  ))}
              </span>
              <span class="importo">{euro(m.totale)}</span>
            </button>
          </li>
        ))}
    </ul>
  );
}
