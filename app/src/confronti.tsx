import { useMemo, useState } from "preact/hooks";
import { confrontaProdotto, confrontaTipologia, DA_CLASSIFICARE, elencoConfronti, tipologie, type Confronto, type RigaAnalisi, type Variante } from "./analisi.ts";
import { giornoEsteso, percento, prezzoUnita } from "./formato.ts";
import { Andamento, Barre, coloreNegozio } from "./grafici.tsx";
import { FiltroNegozi } from "./reparti.tsx";
import type { Archivio, Unita } from "./tipi.ts";

export type Modo = "prodotti" | "tipologie";

interface Props {
  archivio: Archivio;
  righe: RigaAnalisi[];
  modo: Modo;
  onModo: (m: Modo) => void;
  prodotto: string | null;
  tipologia: string | null;
  onProdotto: (id: string) => void;
  onTipologia: (nome: string) => void;
  onIndietro: () => void;
}

const UNITA: Record<Unita, string> = { kg: "al kg", l: "al litro", pz: "al pezzo" };

export function Confronti(props: Props) {
  const { archivio, righe, modo, prodotto, tipologia } = props;
  const [reparto, setReparto] = useState<string | null>(null);
  const nomeNegozio = (id: string) => archivio.negozi.find((n) => n.id === id)?.nome ?? id;
  const confronti = useMemo(() => elencoConfronti(righe), [righe]);
  const tip = useMemo(() => tipologie(righe), [righe]);

  if (prodotto) return <DettaglioProdotto {...props} nomeNegozio={nomeNegozio} />;
  if (tipologia) return <DettaglioTipologia {...props} nomeNegozio={nomeNegozio} />;

  if (!confronti.length)
    return (
      <section class="carta">
        <p class="vuoto">Per confrontare i prezzi servono scontrini con le righe dei prodotti e il loro peso o formato.</p>
      </section>
    );

  const reparti = [...archivio.reparti, DA_CLASSIFICARE].filter((r) => confronti.some((c) => (c.prodotto.reparto ?? DA_CLASSIFICARE.id) === r.id));
  const delReparto = (id: string | null) => !reparto || (id ?? DA_CLASSIFICARE.id) === reparto;
  const visibili = confronti.filter((c) => delReparto(c.prodotto.reparto));
  const tipVisibili = tip.filter((t) => delReparto(t.reparto === DA_CLASSIFICARE.id ? null : t.reparto));
  const tipConfronto = tipVisibili.filter((t) => t.prodotti > 1 || t.negozi > 1);
  const tipSingole = tipVisibili.filter((t) => t.prodotti === 1 && t.negozi === 1);
  const gruppi: [string, Confronto[]][] = [
    ["In più supermercati", visibili.filter((c) => c.negozi > 1)],
    ["Formati diversi nello stesso supermercato", visibili.filter((c) => c.negozi === 1 && c.varianti.length > 1)],
    ["Visti in un solo posto, per ora", visibili.filter((c) => c.varianti.length === 1)],
  ];

  return (
    <>
      <div class="segmenti largo" role="tablist">
        {(["prodotti", "tipologie"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={modo === m} class={modo === m ? "attivo" : ""} onClick={() => props.onModo(m)}>
            {m === "prodotti" ? "Stesso prodotto" : "Per tipologia"}
          </button>
        ))}
      </div>
      <div class="chips" role="group" aria-label="Reparto">
        <button type="button" class={reparto === null ? "attivo" : ""} onClick={() => setReparto(null)}>
          Tutti
        </button>
        {reparti.map((r) => (
          <button key={r.id} type="button" class={reparto === r.id ? "attivo" : ""} onClick={() => setReparto(reparto === r.id ? null : r.id)}>
            {r.nome}
          </button>
        ))}
      </div>
      <p class="nota spiegazione">Si confronta il prezzo pieno per kg, litro o pezzo; se uno vince solo grazie a uno sconto, te lo dico.</p>

      {modo === "prodotti" ? (
        gruppi
          .filter(([, cs]) => cs.length)
          .map(([titolo, cs]) => (
            <section class="carta" key={titolo}>
              <h2>{titolo}</h2>
              <ul class="elenco">
                {cs.map((c) => {
                  const primo = c.varianti[0]!;
                  return (
                    <li key={c.prodotto.id}>
                      <button type="button" onClick={() => props.onProdotto(c.prodotto.id)}>
                        <span class="chi">
                          <strong>{c.prodotto.nome}</strong>
                          <small>
                            {c.varianti.length > 1 ? `Conviene: ${nomeNegozio(primo.negozio)}${c.negozi === 1 ? `, ${primo.formato}` : ""}` : nomeNegozio(primo.negozio)}
                            {c.vinceConSconto ? " · con sconto cambia" : ""}
                            <span class="pallini">
                              {[...new Set(c.varianti.map((v) => v.negozio))].map((n) => (
                                <i key={n} style={{ "--c": coloreNegozio(n) }} title={nomeNegozio(n)} />
                              ))}
                            </span>
                          </small>
                        </span>
                        <span class="quanto">
                          <strong>{prezzoUnita(primo.ultima.pieno, c.prodotto.unita)}</strong>
                          {c.divario !== null && c.divario > 0.005 && <small>il più caro {percento(c.divario)}</small>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
      ) : (
        <>
          <section class="carta">
          <h2>Tipologie da confrontare</h2>
          {!tipConfronto.length && <p class="vuoto">Ancora nessuna: servono almeno due prodotti o due supermercati nella stessa tipologia.</p>}
          <ul class="elenco">
            {tipConfronto
              .map((t) => (
                <li key={t.nome}>
                  <button type="button" onClick={() => props.onTipologia(t.nome)}>
                    <span class="chi">
                      <strong>{t.nome}</strong>
                      <small>
                        {t.prodotti} {t.prodotti === 1 ? "prodotto" : "prodotti"} · {t.negozi} {t.negozi === 1 ? "supermercato" : "supermercati"}
                      </small>
                    </span>
                    <span class="freccia">›</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
        {tipSingole.length > 0 && (
          <section class="carta">
            <h2>Un solo prodotto, per ora</h2>
            <div class="chips">
              {tipSingole.map((t) => (
                <button key={t.nome} type="button" onClick={() => props.onTipologia(t.nome)}>
                  {t.nome}
                </button>
              ))}
            </div>
          </section>
        )}
        </>
      )}
    </>
  );
}

/** Le varianti come barre: lunghezza = prezzo pieno; sotto, quando e se è stato pagato meno grazie allo sconto. */
function VariantiBarre({ c, nomeNegozio, conProdotto, onProdotto }: { c: Confronto; nomeNegozio: (id: string) => string; conProdotto?: boolean; onProdotto?: (id: string) => void }) {
  const unita = c.prodotto.unita;
  return (
    <Barre
      voci={c.varianti.map((v: Variante, i) => ({
        chiave: v.chiave,
        nome: conProdotto ? v.prodotto.nome : nomeNegozio(v.negozio),
        valore: v.ultima.pieno,
        testo: prezzoUnita(v.ultima.pieno, unita),
        colore: coloreNegozio(v.negozio),
        sotto: [
          conProdotto ? nomeNegozio(v.negozio) : "",
          v.formato,
          i === 0 && c.varianti.length > 1 ? "più conveniente" : "",
          v.ultima.scontata ? `in sconto: pagato ${prezzoUnita(v.ultima.pagato, unita)}` : "",
          v.variazione !== null && Math.abs(v.variazione) >= 0.005 ? `${v.variazione > 0 ? "▲" : "▼"} ${percento(v.variazione)} da ${giornoEsteso(v.osservazioni[0]!.data)}` : "",
          `il ${giornoEsteso(v.ultima.data)}`,
        ]
          .filter(Boolean)
          .join(" · "),
        extra: <Andamento valori={v.osservazioni.map((o) => o.pieno)} colore={coloreNegozio(v.negozio)} />,
        ...(onProdotto ? { onClick: () => onProdotto(v.prodotto.id) } : {}),
      }))}
    />
  );
}

function NotaSconto({ c, nomeNegozio }: { c: Confronto; nomeNegozio: (id: string) => string }) {
  const v = c.vinceConSconto;
  if (!v) return null;
  const primo = c.varianti[0]!;
  return (
    <p class="nota sconto">
      Con lo sconto vincerebbe <strong>{c.prodotto.id === v.prodotto.id ? nomeNegozio(v.negozio) : `${v.prodotto.nome} (${nomeNegozio(v.negozio)})`}</strong>: pagato{" "}
      {prezzoUnita(v.ultima.pagato, c.prodotto.unita)}, contro {prezzoUnita(primo.ultima.pieno, c.prodotto.unita)} pieni del più conveniente. Il prezzo pieno lì è{" "}
      {prezzoUnita(v.ultima.pieno, c.prodotto.unita)}.
    </p>
  );
}

function Divario({ c }: { c: Confronto }) {
  if (c.divario === null || c.varianti.length < 2) return null;
  if (c.divario < 0.005) return <p class="nota">Stesso prezzo pieno ovunque.</p>;
  return <p class="nota">Il più caro costa il {percento(c.divario).replace("+", "")} in più del più conveniente.</p>;
}

function DettaglioProdotto({ righe, prodotto, onIndietro, onTipologia, nomeNegozio }: Props & { nomeNegozio: (id: string) => string }) {
  const c = confrontaProdotto(righe, prodotto!);
  if (!c)
    return (
      <>
        <button type="button" class="indietro" onClick={onIndietro}>
          ‹ Indietro
        </button>
        <section class="carta">
          <p class="vuoto">Per questo prodotto non c'è un prezzo per unità: manca il peso o il formato.</p>
        </section>
      </>
    );
  return (
    <>
      <button type="button" class="indietro" onClick={onIndietro}>
        ‹ Indietro
      </button>
      <section class="carta">
        <h2>{c.prodotto.nome}</h2>
        <p class="nota">Prezzo pieno {UNITA[c.prodotto.unita]}, dall'ultimo acquisto in ogni supermercato e formato.</p>
        <VariantiBarre c={c} nomeNegozio={nomeNegozio} />
        <Divario c={c} />
        <NotaSconto c={c} nomeNegozio={nomeNegozio} />
        {c.varianti.length === 1 && <p class="nota">Per ora l'hai preso solo qui: il confronto arriva con il prossimo acquisto altrove.</p>}
      </section>
      {c.prodotto.tipologia && (
        <button type="button" class="bottone largo" onClick={() => onTipologia(c.prodotto.tipologia!)}>
          Tutta la tipologia «{c.prodotto.tipologia}» ›
        </button>
      )}
    </>
  );
}

function DettaglioTipologia({ archivio, righe, tipologia, onIndietro, onProdotto, nomeNegozio }: Props & { nomeNegozio: (id: string) => string }) {
  const [negozio, setNegozio] = useState<string | null>(null);
  const tutte = confrontaTipologia(righe, tipologia!);
  const presenti = new Set(tutte.flatMap((g) => g.confronto.varianti.map((v) => v.negozio)));
  const gruppi = confrontaTipologia(righe, tipologia!, negozio);
  return (
    <>
      <button type="button" class="indietro" onClick={onIndietro}>
        ‹ Indietro
      </button>
      <FiltroNegozi negozi={archivio.negozi.filter((n) => presenti.has(n.id))} scelto={negozio} onScegli={setNegozio} />
      {gruppi.map(({ unita, confronto }) => {
        const prodotti = [...new Set(confronto.varianti.map((v) => v.prodotto.id))];
        return (
          <section class="carta" key={unita}>
            <h2>
              {tipologia} · prezzo pieno {UNITA[unita]}
            </h2>
            <VariantiBarre c={confronto} nomeNegozio={nomeNegozio} conProdotto onProdotto={prodotti.length > 1 ? onProdotto : undefined} />
            <Divario c={confronto} />
            <NotaSconto c={confronto} nomeNegozio={nomeNegozio} />
          </section>
        );
      })}
    </>
  );
}
