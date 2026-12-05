import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { euro } from "./formato.ts";

/** Colore di un supermercato: variabile CSS con ripiego. */
export const coloreNegozio = (id: string) => `var(--n-${id}, var(--n-altro))`;

/* ---------- barre orizzontali ---------- */

export interface Barra {
  chiave: string;
  nome: string;
  valore: number;
  /** Testo a destra della barra */
  testo: string;
  /** Riga piccola sotto il nome */
  sotto?: string;
  colore?: string;
  /** Qualcosa da mostrare accanto alla riga piccola, come l'andamento del prezzo */
  extra?: ComponentChildren;
  onClick?: () => void;
}

/** Barre orizzontali: lunghezza proporzionale al valore più grande. Nomi e valori sono testo, il colore dice solo chi è. */
export function Barre({ voci, massimo }: { voci: Barra[]; massimo?: number }) {
  const max = massimo ?? Math.max(...voci.map((v) => v.valore), 0.0001);
  return (
    <ul class="barre">
      {voci.map((v) => {
        const contenuto = (
          <>
            <span class="nome">{v.nome}</span>
            <span class="barra">
              <i style={{ width: `${Math.max((v.valore / max) * 100, 1.5)}%` }} />
            </span>
            <span class="importo">{v.testo}</span>
            {(v.sotto || v.extra) && (
              <span class="conto">
                {v.sotto}
                {v.extra}
              </span>
            )}
          </>
        );
        return (
          <li key={v.chiave} style={{ "--c": v.colore ?? "var(--neutro)" }}>
            {v.onClick ? (
              <button type="button" class="riga-barra" onClick={v.onClick}>
                {contenuto}
              </button>
            ) : (
              <div class="riga-barra">{contenuto}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- colonne impilate ---------- */

export interface Colonna {
  etichetta: string;
  /** Per il riquadro sotto il grafico: "novembre 2026" */
  titolo: string;
  parti: { id: string; nome: string; valore: number }[];
}

/** Arrotonda il massimo dell'asse a un valore leggibile: 40, 50, 100, 150… */
function tetto(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * p >= v) ?? 10) * p;
}

/** Un rettangolo con gli angoli in alto arrotondati: la fine del dato, ancorata alla base. */
function rettangolo(x: number, y: number, l: number, a: number, r: number): string {
  const rr = Math.min(r, l / 2, a);
  return `M${x},${y + a}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + l - rr}Q${x + l},${y} ${x + l},${y + rr}V${y + a}Z`;
}

/**
 * Spesa mese per mese, ogni colonna divisa per supermercato.
 * Si tocca una colonna per leggerne i numeri; legenda sempre presente.
 */
export function ColonneImpilate({ colonne, legenda }: { colonne: Colonna[]; legenda: { id: string; nome: string }[] }) {
  const [scelta, setScelta] = useState<number | null>(null);
  const L = 320;
  const A = 140;
  const sinistra = 34;
  const basso = 18;
  const alto = 6;
  const totali = colonne.map((c) => c.parti.reduce((t, p) => t + p.valore, 0));
  const max = tetto(Math.max(...totali, 0));
  const passo = (L - sinistra) / colonne.length;
  const larghezza = Math.min(passo * 0.62, 26);
  const scala = (v: number) => (v / max) * (A - basso - alto);
  const base = A - basso;
  const attiva = scelta !== null ? colonne[scelta] : null;

  return (
    <div class="colonne">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Spesa mese per mese, divisa per supermercato">
        {[0, 0.5, 1].map((f) => (
          <g key={f} class="griglia-asse">
            <line x1={sinistra} x2={L} y1={base - scala(max * f)} y2={base - scala(max * f)} />
            <text x={sinistra - 6} y={base - scala(max * f) + 3} text-anchor="end">
              {Math.round(max * f)}
            </text>
          </g>
        ))}
        {colonne.map((c, i) => {
          const x = sinistra + passo * i + (passo - larghezza) / 2;
          let y = base;
          const parti = c.parti.filter((p) => p.valore > 0);
          return (
            <g key={c.etichetta + i} class={scelta === i ? "attiva" : scelta !== null ? "spenta" : ""}>
              {parti.map((p, k) => {
                const h = scala(p.valore);
                const top = k === parti.length - 1;
                // 2 px di stacco tra un pezzo e l'altro
                const hh = Math.max(h - (top ? 0 : 2), 0.5);
                y -= h;
                return <path key={p.id} d={rettangolo(x, y + (top ? 0 : 2), larghezza, hh, top ? 4 : 0)} style={{ fill: coloreNegozio(p.id) }} />;
              })}
              <text x={x + larghezza / 2} y={A - 4} text-anchor="middle" class="etichetta-asse">
                {c.etichetta}
              </text>
              <rect
                class="bersaglio"
                x={sinistra + passo * i}
                y={0}
                width={passo}
                height={A}
                onClick={() => setScelta(scelta === i ? null : i)}
                aria-label={`${c.titolo}: ${euro(totali[i]!)}`}
              />
            </g>
          );
        })}
      </svg>
      <div class="legenda-serie">
        {legenda.map((l) => (
          <span key={l.id} style={{ "--c": coloreNegozio(l.id) }}>
            <i />
            {l.nome}
          </span>
        ))}
      </div>
      <p class="lettura" aria-live="polite">
        {attiva ? (
          <>
            <strong>
              {attiva.titolo}: {euro(totali[scelta!]!)}
            </strong>
            {attiva.parti
              .filter((p) => p.valore > 0)
              .map((p) => (
                <span key={p.id}>
                  {" "}
                  · {p.nome} {euro(p.valore)}
                </span>
              ))}
          </>
        ) : (
          "Tocca una colonna per i dettagli."
        )}
      </p>
    </div>
  );
}

/* ---------- andamento di un prezzo ---------- */

/** Linea sottile del prezzo pieno nel tempo, con un punto sull'ultimo valore. */
export function Andamento({ valori, colore }: { valori: number[]; colore: string }) {
  if (valori.length < 2) return null;
  const L = 64;
  const A = 20;
  const min = Math.min(...valori);
  const max = Math.max(...valori);
  const y = (v: number) => (max === min ? A / 2 : 3 + (1 - (v - min) / (max - min)) * (A - 6));
  const x = (i: number) => 3 + (i / (valori.length - 1)) * (L - 6);
  const d = valori.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return (
    <svg class="andamento" viewBox={`0 0 ${L} ${A}`} width={L} height={A} aria-hidden="true">
      <path d={d} style={{ stroke: colore }} />
      <circle cx={x(valori.length - 1)} cy={y(valori[valori.length - 1]!)} r={2.5} style={{ fill: colore }} />
    </svg>
  );
}
