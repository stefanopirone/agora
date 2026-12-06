import { useMemo } from "preact/hooks";
import { andamento, DA_CLASSIFICARE, periodoPrecedente, prodottiReparto, repartoPerSede, speseReparti, variazione, type Periodo, type RigaAnalisi } from "./analisi.ts";
import { euro, maiuscola, MESI, MESI_INIZIALI, percento, prezzoUnita, quantita, quota } from "./formato.ts";
import { Barre, ColonneImpilate, coloreNegozio, type Colonna } from "./grafici.tsx";
import type { Nomi } from "./sedi.ts";
import type { Archivio } from "./tipi.ts";

interface Props {
  archivio: Archivio;
  righe: RigaAnalisi[];
  nomi: Nomi;
  periodo: Periodo;
  /** Punto vendita scelto nel filtro, o null per tutti */
  sede: string | null;
  onSede: (id: string | null) => void;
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

/** I punti vendita che compaiono nelle righe, nell'ordine delle sedi. */
export function sediConDati(nomi: Nomi, righe: { sede: string }[]): string[] {
  const ids = new Set(righe.map((r) => r.sede));
  return nomi.sedi.filter((s) => ids.has(s.id)).map((s) => s.id);
}

export function FiltroSedi({ sedi, nomi, scelta, onScegli }: { sedi: string[]; nomi: Nomi; scelta: string | null; onScegli: (id: string | null) => void }) {
  if (sedi.length < 2) return null;
  return (
    <div class="chips" role="group" aria-label="Punto vendita">
      <button type="button" class={scelta === null ? "attivo" : ""} onClick={() => onScegli(null)}>
        Tutti
      </button>
      {sedi.map((id) => (
        <button key={id} type="button" class={scelta === id ? "attivo" : ""} style={{ "--c": coloreNegozio(nomi.catena(id)) }} title={nomi.indirizzo(id) ?? undefined} onClick={() => onScegli(scelta === id ? null : id)}>
          <i />
          {nomi.breve(id)}
        </button>
      ))}
    </div>
  );
}

/** Andamento: le colonne sono divise per catena (un colore per catena). */
function colonneAndamento(righe: RigaAnalisi[], reparto: string | null, p: Periodo, sede: string | null, archivio: Archivio): { colonne: Colonna[]; legenda: { id: string; nome: string }[] } {
  const mesi = andamento(righe, reparto, p, sede);
  const catene = archivio.negozi.filter((n) => mesi.some((m) => (m.perNegozio[n.id] ?? 0) > 0));
  return {
    legenda: catene,
    colonne: mesi.map((m) => ({
      etichetta: p.vista === "anno" ? MESI_INIZIALI[m.mese - 1]! : MESI[m.mese - 1]!.slice(0, 3),
      titolo: `${maiuscola(MESI[m.mese - 1]!)} ${m.anno}`,
      parti: catene.map((n) => ({ id: n.id, nome: n.nome, valore: m.perNegozio[n.id] ?? 0 })),
    })),
  };
}

export function Reparti(props: Props) {
  const { archivio, righe, nomi, periodo, sede, reparto } = props;
  const sedi = useMemo(() => sediConDati(nomi, righe), [nomi, righe]);

  if (!righe.length)
    return (
      <section class="carta">
        <p class="vuoto">Questi scontrini non hanno le righe dei prodotti: servono per dividere la spesa per reparto.</p>
      </section>
    );

  if (reparto) return <DettaglioReparto {...props} sedi={sedi} />;

  const spese = speseReparti(archivio, righe, periodo, sede);
  const precedente = spese.voci.reduce((t, v) => t + v.precedente, 0);
  // Se nel periodo prima non c'è niente, lo si dice una volta sola in alto.
  const confrontaRighe = precedente > 0;
  const andam = colonneAndamento(righe, null, periodo, sede, archivio);
  return (
    <>
      <FiltroSedi sedi={sedi} nomi={nomi} scelta={sede} onScegli={props.onSede} />
      <section class="carta">
        <h2>
          Spesa per reparto · {etichettaPeriodo(periodo)}
          {sede ? ` · ${nomi.breve(sede)}` : ""}
        </h2>
        {spese.totale === 0 ? (
          <p class="vuoto">Nessun prodotto in questo periodo{sede ? " in questo punto vendita" : ""}.</p>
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
        <ColonneImpilate colonne={andam.colonne} legenda={andam.legenda} />
      </section>
    </>
  );
}

function DettaglioReparto({ archivio, righe, nomi, periodo, sede, reparto, sedi, onSede, onProdotto, onTipologia, onIndietro }: Props & { sedi: string[] }) {
  const id = reparto!;
  const info = [...archivio.reparti, DA_CLASSIFICARE].find((r) => r.id === id) ?? { id, nome: id };
  const spese = speseReparti(archivio, righe, periodo, sede).voci.find((v) => v.reparto.id === id);
  const dove = repartoPerSede(righe, periodo, id);
  const totaleDove = dove.reduce((t, d) => t + d.totale, 0);
  const prodotti = prodottiReparto(righe, periodo, id, sede);
  const tipologie = [...new Set(righe.filter((r) => r.reparto === id && r.prodotto.tipologia).map((r) => r.prodotto.tipologia!))].sort();
  const andam = colonneAndamento(righe, id, periodo, sede, archivio);

  return (
    <>
      <button type="button" class="indietro" onClick={onIndietro}>
        ‹ Reparti
      </button>
      <FiltroSedi sedi={sedi} nomi={nomi} scelta={sede} onScegli={onSede} />
      <section class="carta">
        <h2>
          {info.nome} · {etichettaPeriodo(periodo)}
          {sede ? ` · ${nomi.breve(sede)}` : ""}
        </h2>
        <p class="cifra">{euro(spese?.totale ?? 0)}</p>
        <p class="nota">{confrontoPeriodo(spese?.totale ?? 0, spese?.precedente ?? 0, periodo)}</p>
      </section>

      {!sede && dove.length > 0 && (
        <section class="carta">
          <h2>Dove l'hai comprato</h2>
          <Barre
            voci={dove.map((d) => ({
              chiave: d.sede,
              nome: nomi.breve(d.sede),
              valore: d.totale,
              testo: euro(d.totale),
              sotto: [`${quota(d.totale / totaleDove)} del reparto`, nomi.indirizzo(d.sede) ?? ""].filter(Boolean).join(" · "),
              colore: coloreNegozio(nomi.catena(d.sede)),
            }))}
          />
        </section>
      )}

      <section class="carta">
        <h2>Andamento</h2>
        <ColonneImpilate colonne={andam.colonne} legenda={andam.legenda} />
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
                        {p.sedi.map((s) => (
                          <i key={s} style={{ "--c": coloreNegozio(nomi.catena(s)) }} title={nomi.breve(s)} />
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
