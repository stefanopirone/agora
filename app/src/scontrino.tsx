import { DA_CLASSIFICARE, type RigaAnalisi } from "./analisi.ts";
import { euro, giornoEsteso, prezzoUnita, quantita } from "./formato.ts";
import { coloreNegozio } from "./grafici.tsx";
import { idSede, type Nomi } from "./sedi.ts";
import type { Archivio, Scontrino } from "./tipi.ts";

interface Props {
  archivio: Archivio;
  scontrino: Scontrino;
  /** Le righe già arricchite (prezzo per unità, reparto) di questo scontrino */
  righe: RigaAnalisi[];
  nomi: Nomi;
  onProdotto: (id: string) => void;
  onIndietro: () => void;
}

/** Il dettaglio di una spesa: testata, pagamenti e tutte le righe, divise per reparto. */
export function DettaglioScontrino({ archivio, scontrino: s, righe, nomi, onProdotto, onIndietro }: Props) {
  const sede = idSede(s);
  const reparti = [...archivio.reparti, DA_CLASSIFICARE];
  const gruppi = reparti
    .map((r) => ({ reparto: r, righe: righe.filter((x) => x.reparto === r.id) }))
    .filter((g) => g.righe.length > 0);
  const sommaRighe = righe.reduce((t, r) => t + r.riga.pagato, 0);
  const sommaSconti = s.scontiTotale.reduce((t, x) => t + x.importo, 0);
  const torna = Math.abs(sommaRighe + sommaSconti - s.totale) < 0.011;
  const scontiRighe = righe.reduce((t, r) => t + r.riga.sconto, 0);
  const pezzi = righe.reduce((t, r) => t + r.riga.pezzi, 0);

  return (
    <>
      <button type="button" class="indietro" onClick={onIndietro}>
        ‹ Indietro
      </button>

      <section class="carta testata-scontrino" style={{ "--c": coloreNegozio(s.negozio) }}>
        <p class="catena">
          <i />
          {nomi.breve(sede)}
        </p>
        <h2>
          {giornoEsteso(s.data)}
          {s.ora ? `, ${s.ora}` : ""}
        </h2>
        {(s.puntoVendita || nomi.indirizzo(sede)) && <p class="nota">{[s.puntoVendita?.split(",")[0], nomi.indirizzo(sede)].filter(Boolean).join(" · ")}</p>}
        <p class="cifra">{euro(s.totale)}</p>
        <ul class="pagamenti">
          {s.pagamenti.map((p, i) => (
            <li key={i}>
              <span>{p.buoniPasto && !/buon/i.test(p.metodo) ? `${p.metodo} (buoni pasto)` : p.metodo}</span>
              <span>{euro(p.importo)}</span>
            </li>
          ))}
        </ul>
        <p class="nota piccola">
          {[
            pezzi ? `${pezzi} articoli` : "",
            scontiRighe > 0.005 ? `${euro(scontiRighe)} di sconti sui prodotti` : "",
            s.risparmio && s.risparmio > 0 ? `risparmio dichiarato ${euro(s.risparmio)}` : "",
            s.documento ? `documento ${s.documento}` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </section>

      {!righe.length && (
        <section class="carta">
          <p class="vuoto">Di questo scontrino c'è solo il totale: le righe dei prodotti non sono state trascritte.</p>
        </section>
      )}

      {gruppi.map((g) => {
        const subtotale = g.righe.reduce((t, r) => t + r.riga.pagato, 0);
        return (
          <section class="carta" key={g.reparto.id}>
            <h2 class="con-totale">
              <span>{g.reparto.nome}</span>
              <span>{euro(subtotale)}</span>
            </h2>
            <ul class="elenco righe-scontrino">
              {g.righe.map((r, i) => {
                const u = r.prodotto.unita;
                const dettagli = [
                  r.riga.marcaFormato,
                  r.riga.pezzi > 1 ? `${r.riga.pezzi} × ${euro(r.riga.prezzoUnitario)}` : "",
                  // Il peso dei prodotti sfusi, se il formato non lo dice già
                  r.quantita && u !== "pz" && r.riga.pezzi === 1 && !/\d/.test(r.riga.marcaFormato ?? "") ? quantita(r.quantita, u) : "",
                ].filter(Boolean);
                return (
                  <li key={i}>
                    <button type="button" onClick={() => onProdotto(r.prodotto.id)}>
                      <span class="chi">
                        <strong>{r.prodotto.nome}</strong>
                        {dettagli.length > 0 && <small>{dettagli.join(" · ")}</small>}
                        {r.pieno !== null && (
                          <small>
                            {r.scontata && r.pagatoUnita !== null
                              ? `${prezzoUnita(r.pagatoUnita, u)} pagati, ${prezzoUnita(r.pieno, u)} pieno`
                              : prezzoUnita(r.pieno, u)}
                          </small>
                        )}
                        {r.riga.voce && <small class="voce">{r.riga.voce}</small>}
                      </span>
                      <span class="quanto">
                        <strong>{euro(r.riga.pagato)}</strong>
                        {r.scontata && (
                          <small>
                            <s>{euro(r.riga.pezzi * r.riga.prezzoUnitario)}</s> −{euro(r.riga.sconto)}
                          </small>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {s.scontiTotale.length > 0 && (
        <section class="carta">
          <h2>Sconti sul totale</h2>
          <ul class="pagamenti">
            {s.scontiTotale.map((x, i) => (
              <li key={i}>
                <span>{x.descrizione}</span>
                <span>{euro(x.importo)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {righe.length > 0 && (
        <p class={`nota controllo ${torna ? "" : "errore"}`}>
          {torna
            ? `Le righe${s.scontiTotale.length ? " e gli sconti sul totale" : ""} fanno ${euro(sommaRighe + sommaSconti)}: tornano con il totale.`
            : `Attenzione: le righe fanno ${euro(sommaRighe + sommaSconti)}, il totale è ${euro(s.totale)}.`}
        </p>
      )}
    </>
  );
}
