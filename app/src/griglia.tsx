import { useRef } from "preact/hooks";
import { livelloConteggio, livelloImporto, SOGLIE_CONTEGGIO, SOGLIE_IMPORTO, type RigaGriglia } from "./calcoli.ts";
import { èFineSettimana, euro, MESI_INIZIALI } from "./formato.ts";

export type Vista = "mese" | "anno";

export interface Selezione {
  /** id del punto vendita */
  sede: string;
  indice: number;
}

interface Props {
  vista: Vista;
  anno: number;
  mese: number;
  righe: RigaGriglia[];
  selezione: Selezione | null;
  /** -1 = periodo prima, +1 = periodo dopo: serve all'animazione */
  verso: number;
  onSeleziona: (s: Selezione | null) => void;
  onSposta: (di: number) => void;
  /** Riga piccola sotto il nome della catena, quando serve a distinguere il punto vendita */
  luogo: (sede: string) => string | null;
}

/** Colonne da etichettare nella vista mensile: 1, 5, 10 … 25 (il 30 uscirebbe dal bordo). */
const etichettaGiorno = (g: number) => g === 1 || (g % 5 === 0 && g < 30);

export function Griglia({ vista, anno, mese, righe, selezione, verso, onSeleziona, onSposta, luogo }: Props) {
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const colonne = righe[0]?.celle.length ?? 0;

  const giù = (e: PointerEvent) => {
    inizio.current = { x: e.clientX, y: e.clientY };
  };
  const su = (e: PointerEvent) => {
    const i = inizio.current;
    inizio.current = null;
    if (!i) return;
    const dx = e.clientX - i.x;
    const dy = e.clientY - i.y;
    // Uno swipe vero: abbastanza lungo e più orizzontale che verticale.
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) onSposta(dx < 0 ? 1 : -1);
  };

  return (
    <div class="griglia-area" onPointerDown={giù} onPointerUp={su} onPointerCancel={() => (inizio.current = null)}>
      <div
        key={`${vista}-${anno}-${mese}`}
        class={`griglia ${vista} ${verso > 0 ? "da-destra" : verso < 0 ? "da-sinistra" : ""}`}
        style={{ "--colonne": colonne }}
        role="grid"
        aria-label={vista === "mese" ? "Spese per supermercato e giorno" : "Spese per supermercato e mese"}
      >
        <div class="intestazione" role="row">
          <span />
          {Array.from({ length: colonne }, (_, i) => (
            <span key={i} class={vista === "mese" && èFineSettimana(anno, mese, i + 1) ? "festivo" : ""}>
              {vista === "anno" ? MESI_INIZIALI[i] : etichettaGiorno(i + 1) ? i + 1 : ""}
            </span>
          ))}
        </div>
        {righe.map((r) => (
          <div class="riga" role="row" key={r.sede.id} style={{ "--c": `var(--n-${r.sede.negozio}, var(--n-altro))` }}>
            <span class="negozio">
              <span>
                {r.sede.catena}
                {luogo(r.sede.id) && <small>{luogo(r.sede.id)}</small>}
              </span>
            </span>
            {r.celle.map((c, i) => {
              const livello = vista === "mese" ? livelloImporto(c.importo) : livelloConteggio(c.scontrini.length);
              const scelta = selezione?.sede === r.sede.id && selezione.indice === i;
              const nome = [r.sede.catena, luogo(r.sede.id)].filter(Boolean).join(" ");
              const titolo =
                vista === "mese"
                  ? `${nome}, ${i + 1}: ${c.scontrini.length ? euro(c.importo) : "nessuna spesa"}`
                  : `${nome}, mese ${i + 1}: ${c.scontrini.length} spese`;
              return (
                <button
                  key={i}
                  type="button"
                  class={`q l${livello}${scelta ? " scelta" : ""}`}
                  aria-label={titolo}
                  title={titolo}
                  onClick={() => onSeleziona(scelta || !c.scontrini.length ? null : { sede: r.sede.id, indice: i })}
                />
              );
            })}
          </div>
        ))}
      </div>
      <Legenda vista={vista} />
    </div>
  );
}

function Legenda({ vista }: { vista: Vista }) {
  const voci =
    vista === "mese"
      ? [`fino a ${SOGLIE_IMPORTO[0]} €`, `${SOGLIE_IMPORTO[0]}–${SOGLIE_IMPORTO[1]} €`, `${SOGLIE_IMPORTO[1]}–${SOGLIE_IMPORTO[2]} €`, `oltre ${SOGLIE_IMPORTO[2]} €`]
      : ["1 spesa", `2–${SOGLIE_CONTEGGIO[1]}`, `${SOGLIE_CONTEGGIO[1] + 1}–${SOGLIE_CONTEGGIO[2]}`, `${SOGLIE_CONTEGGIO[2] + 1} o più`];
  return (
    <div class="legenda" aria-hidden="true">
      <span>{vista === "mese" ? "Speso nel giorno" : "Spese nel mese"}</span>
      <span class="scala">
        {voci.map((v, i) => (
          <span key={v} class="voce">
            <i class={`q l${i + 1}`} />
            {v}
          </span>
        ))}
      </span>
    </div>
  );
}
