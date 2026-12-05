import { useMemo } from "preact/hooks";
import { andamento, DA_CLASSIFICARE, periodoPrecedente, prodottiReparto, repartoPerNegozio, speseReparti, variazione, type Periodo, type RigaAnalisi } from "./analisi.ts";
import { euro, maiuscola, MESI, MESI_INIZIALI, percento, prezzoUnita, quantita, quota } from "./formato.ts";
import { Barre, ColonneImpilate, coloreNegozio, type Colonna } from "./grafici.tsx";
import type { Archivio, Negozio } from "./tipi.ts";

interface Props {
  archivio: Archivio;
  righe: RigaAnalisi[];
  periodo: Periodo;
  negozio: string | null;
  onNegozio: (id: string | null) => void;
  reparto: string | null;
  onReparto: (id: string) => void;
  onProdotto: (id: string) => void;
  onTipologia: (nome: string) => void;
  onIndietro: () => void;
}

export const etichettaPeriodo = (p: Periodo) => (p.vista === "anno" ? String(p.anno) : `${MESI[p.mese - 1]} ${p.anno}`);

/** "▲ +12% rispetto a novembre 2026", con freccia e segno: non si legge solo dal colore. */
export function confrontoPeriodo(ora: number, prima: number, p: Periodo): string {
  const rispetto = etichettaPeriodo(periodoPrecedente(p));
  const v = variazione(ora, prima);
  if (v === null) return ora > 0 ? `nessuna spesa a ${rispetto} con cui confrontare` : "";
  if (ora === 0) return `${euro(prima)} a ${rispetto}`;
  if (Math.abs(v) < 0.005) return `come a ${rispetto}`;
  return `${v > 0 ? "▲" : "▼"} ${percento(v)} rispetto a ${rispetto}`;
}

export function negoziConDati(a: Archivio, righe: RigaAnalisi[]): Negozio[] {
  const ids = new Set(righe.map((r) => r.negozio));
  return a.negozi.filter((n) => ids.has(n.id));
}

export function FiltroNegozi({ negozi, scelto, onScegli }: { negozi: Negozio[]; scelto: string | null; onScegli: (id: string | null) => void }) {
  if (negozi.length < 2) return null;
  return (
    <div class="chips" role="group" aria-label="Supermercato">
      <button type="button" class={scelto === null ? "attivo" : ""} onClick={() => onScegli(null)}>
        Tutti
      </button>
      {negozi.map((n) => (
        <button key={n.id} type="button" class={scelto === n.id ? "attivo" : ""} style={{ "--c": coloreNegozio(n.id) }} onClick={() => onScegli(scelto === n.id ? null : n.id)}>
          <i />
          {n.nome}
        </button>
      ))}
    </div>
  );
}

function colonneAndamento(righe: RigaAnalisi[], reparto: string | null, p: Periodo, negozio: string | null, negozi: Negozio[]): Colonna[] {
  return andamento(righe, reparto, p, negozio).map((m) => ({
    etichetta: p.vista === "anno" ? MESI_INIZIALI[m.mese - 1]! : MESI[m.mese - 1]!.slice(0, 3),
    titolo: `${maiuscola(MESI[m.mese - 1]!)} ${m.anno}`,
    parti: negozi.map((n) => ({ id: n.id, nome: n.nome, valore: m.perNegozio[n.id] ?? 0 })),
  }));
}

export function Reparti(props: Props) {
  const { archivio, righe, periodo, negozio, reparto } = props;
  const negozi = useMemo(() => negoziConDati(archivio, righe), [archivio, righe]);

  if (!righe.length)
    return (
      <section class="carta">
        <p class="vuoto">Questi scontrini non hanno le righe dei prodotti: servono per dividere la spesa per reparto.</p>
      </section>
    );

  if (reparto) return <DettaglioReparto {...props} negozi={negozi} />;

  const spese = speseReparti(archivio, righe, periodo, negozio);
  const precedente = spese.voci.reduce((t, v) => t + v.precedente, 0);
  // Se nel periodo prima non c'è niente, lo si dice una volta sola in alto.
  const confrontaRighe = precedente > 0;
  return (
    <>
      <FiltroNegozi negozi={negozi} scelto={negozio} onScegli={props.onNegozio} />
      <section class="carta">
        <h2>Spesa per reparto · {etichettaPeriodo(periodo)}</h2>
        {spese.totale === 0 ? (
          <p class="vuoto">Nessun prodotto in questo periodo{negozio ? " in questo supermercato" : ""}.</p>
        ) : (
          <>
            <p class="cifra">{euro(spese.totale)}</p>
            <p class="nota">{confrontoPeriodo(spese.totale, precedente, periodo)}</p>
            <Barre
              voci={spese.voci.map((v) => ({
                chiave: v.reparto.id,
                nome: v.reparto.nome,
                valore: v.totale,
                testo: euro(v.totale),
                sotto: [spese.totale > 0 && v.totale > 0 ? `${quota(v.totale / spese.totale)} della spesa` : "", confrontaRighe ? confrontoPeriodo(v.totale, v.precedente, periodo) : ""]
                  .filter(Boolean)
                  .join(" · "),
                onClick: () => props.onReparto(v.reparto.id),
              }))}
            />
            {spese.scontiTotale < 0 && <p class="nota piccola">Sconti sul totale degli scontrini: {euro(spese.scontiTotale)}, non divisi per reparto.</p>}
          </>
        )}
      </section>
      <section class="carta">
        <h2>Andamento</h2>
        <ColonneImpilate colonne={colonneAndamento(righe, null, periodo, negozio, negozi)} legenda={negozio ? negozi.filter((n) => n.id === negozio) : negozi} />
      </section>
    </>
  );
}

function DettaglioReparto({ archivio, righe, periodo, negozio, reparto, negozi, onNegozio, onProdotto, onTipologia, onIndietro }: Props & { negozi: Negozio[] }) {
  const id = reparto!;
  const info = [...archivio.reparti, DA_CLASSIFICARE].find((r) => r.id === id) ?? { id, nome: id };
  const spese = speseReparti(archivio, righe, periodo, negozio).voci.find((v) => v.reparto.id === id);
  const dove = repartoPerNegozio(righe, periodo, id, negozi);
  const totaleDove = dove.reduce((t, d) => t + d.totale, 0);
  const prodotti = prodottiReparto(righe, periodo, id, negozio);
  const tipologie = [...new Set(righe.filter((r) => r.reparto === id && r.prodotto.tipologia).map((r) => r.prodotto.tipologia!))].sort();

  return (
    <>
      <button type="button" class="indietro" onClick={onIndietro}>
        ‹ Reparti
      </button>
      <FiltroNegozi negozi={negozi} scelto={negozio} onScegli={onNegozio} />
      <section class="carta">
        <h2>
          {info.nome} · {etichettaPeriodo(periodo)}
        </h2>
        <p class="cifra">{euro(spese?.totale ?? 0)}</p>
        <p class="nota">{confrontoPeriodo(spese?.totale ?? 0, spese?.precedente ?? 0, periodo)}</p>
      </section>

      {!negozio && dove.length > 0 && (
        <section class="carta">
          <h2>Dove l'hai comprato</h2>
          <Barre
            voci={dove.map((d) => ({
              chiave: d.negozio.id,
              nome: d.negozio.nome,
              valore: d.totale,
              testo: euro(d.totale),
              sotto: `${quota(d.totale / totaleDove)} del reparto`,
              colore: coloreNegozio(d.negozio.id),
            }))}
          />
        </section>
      )}

      <section class="carta">
        <h2>Andamento</h2>
        <ColonneImpilate colonne={colonneAndamento(righe, id, periodo, negozio, negozi)} legenda={negozio ? negozi.filter((n) => n.id === negozio) : negozi} />
      </section>

      {prodotti.length > 0 && (
        <section class="carta">
          <h2>Prodotti</h2>
          <ul class="elenco">
            {prodotti.map((p) => (
              <li key={p.prodotto.id}>
                <button type="button" onClick={() => onProdotto(p.prodotto.id)}>
                  <span class="chi">
                    <strong>{p.prodotto.nome}</strong>
                    <small>
                      {[p.quantita > 0 ? quantita(p.quantita, p.prodotto.unita) : "", `${p.acquisti} ${p.acquisti === 1 ? "acquisto" : "acquisti"}`].filter(Boolean).join(" · ")}
                      <span class="pallini">
                        {p.negozi.map((n) => (
                          <i key={n} style={{ "--c": coloreNegozio(n) }} title={negozi.find((x) => x.id === n)?.nome} />
                        ))}
                      </span>
                    </small>
                  </span>
                  <span class="quanto">
                    <strong>{euro(p.totale)}</strong>
                    {p.medio !== null && <small>media {prezzoUnita(p.medio, p.prodotto.unita)}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tipologie.length > 0 && (
        <section class="carta">
          <h2>Confronta per tipologia</h2>
          <div class="chips">
            {tipologie.map((t) => (
              <button key={t} type="button" onClick={() => onTipologia(t)}>
                {t}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
