# Agorà

Dove e quanto si spende per la spesa, scontrino per scontrino: in quali supermercati si va, quanto si spende, e (presto) dove conviene comprare cosa.

**Sul telefono:** https://stefanopirone.github.io/agora/ → in Chrome (Android) menu ⋮ → "Aggiungi a schermata Home"; su iPhone, in Safari, Condividi → "Aggiungi alla schermata Home".

```
app/          l'app (Preact + Vite), pubblicata su GitHub Pages
app/scripts/  dal-foglio.ts: dal foglio dati al file da importare
FORMATO.md    il formato del file (agora/1)
.github/      a ogni push su main: test, build e pubblicazione
```

## I dati restano sul telefono

L'app e il formato sono pubblici, gli scontrini no. Chi apre il link senza aver importato nulla vede **dati di esempio** inventati. Con **Importa** si carica un file `agora.json`: l'app lo salva in IndexedDB, solo su quel telefono, e un file nuovo sostituisce il precedente. "Togli i miei dati" lo cancella.

Il file **non va messo nel repo**.

## Da dove arrivano i dati

1. Gli scontrini (e le etichette dei prodotti pesati) vengono fotografati e trascritti nel foglio "Banca dati spesa alimentare", con tre schede: **Righe** (un articolo per riga), **Prodotti** (anagrafica con reparto e tipologia) e **Scontrini** (testata: data, negozio, totale, pagamenti).
2. Le tre schede si scaricano come CSV in una cartella (`Righe.csv`, `Prodotti.csv`, `Scontrini.csv`).
3. Si genera il file:

   ```bash
   cd app && npm install
   npm run dal-foglio -- ../dati agora.json
   ```

   Lo script controlla che per ogni scontrino la somma delle righe e dei pagamenti torni con il totale, e segnala i prodotti che mancano dall'anagrafica.
4. Si importa `agora.json` nell'app dal telefono.

## Cosa c'è

- **Griglia mensile**: una riga per supermercato, un quadratino per giorno. Più il colore è pieno, più si è speso quel giorno (fino a 20 €, 50 €, 100 €, oltre).
- **Griglia annuale**: un quadratino per mese; l'intensità dice quante volte ci si è andati (1, 2–3, 4–6, 7 o più).
- **Swipe** a destra e a sinistra (o le frecce) per cambiare mese o anno. Toccando un quadratino si vedono gli scontrini di quel giorno o mese.
- **Riepilogo** del periodo: totale, numero di spese, quota in buoni pasto, spesa per supermercato; nel mese l'elenco degli scontrini, nell'anno il mese per mese.

In arrivo: dettaglio per reparto (pesce, carne, frutta e verdura, banco salumi e formaggi, colazione, dispensa, bevande, casalinghi) e confronti dei prezzi, esatti (stesso prodotto in supermercati diversi) e per tipologia (le birre tra loro), sempre sul prezzo pieno con una nota per chi vince grazie allo sconto.

## Provarla sul computer

```bash
cd app && npm install && npm run dev
npm test
```
