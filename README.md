# Agorà

Dove e quanto si spende per la spesa, scontrino per scontrino: in quali supermercati si va, quanto si spende per reparto e dove conviene comprare cosa.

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
   Nella scheda Scontrini le colonne **Indirizzo** e **Città** dicono in quale punto vendita si è fatta la spesa.
2. Le tre schede si scaricano come CSV in una cartella (`Righe.csv`, `Prodotti.csv`, `Scontrini.csv`).
3. Si genera il file:

   ```bash
   cd app && npm install
   npm run dal-foglio -- ../dati agora.json
   ```

   Lo script controlla che per ogni scontrino la somma delle righe e dei pagamenti torni con il totale, e segnala i prodotti che mancano dall'anagrafica.
4. Si importa `agora.json` nell'app dal telefono.

## Cosa c'è

Tre sezioni, in basso: **Calendario**, **Reparti**, **Confronti**. Il tasto indietro del telefono torna al passo prima.

Ogni **punto vendita** (catena + indirizzo e città) è distinto: due Conad in posti diversi hanno righe, totali e prezzi propri. Il colore è quello della catena; dove serve, accanto al nome compare la città (o la via, se la catena ha due negozi nella stessa città).

**Calendario**
- Griglia mensile: una riga per supermercato, un quadratino per giorno. Più il colore è pieno, più si è speso quel giorno (fino a 20 €, 50 €, 100 €, oltre).
- Griglia annuale: un quadratino per mese; l'intensità dice quante volte ci si è andati (1, 2–3, 4–6, 7 o più).
- Swipe a destra e a sinistra (o le frecce) per cambiare mese o anno; toccando un quadratino si vedono gli scontrini.
- Riepilogo del periodo: totale, quota in buoni pasto, spesa per supermercato; nel mese l'elenco degli scontrini, nell'anno il mese per mese.
- **Dettaglio dello scontrino**: toccando una spesa (nell'elenco o nel riquadro di un quadratino) si vedono negozio e indirizzo, pagamenti, sconti e tutte le righe divise per reparto, con il prezzo per kg, litro o pezzo e la voce com'è scritta sullo scontrino. Toccando una riga si apre il confronto di quel prodotto.

**Reparti** (pesce, carne, frutta e verdura, banco salumi e formaggi, colazione, dispensa, bevande, casalinghi)
- Spesa per reparto nel mese o nell'anno scelto, con la variazione rispetto al periodo prima; filtro per supermercato.
- Per ogni reparto: dove l'hai comprato, andamento mese per mese diviso per supermercato, prodotti con quantità e prezzo medio pagato.
- I buoni sconto sul totale dello scontrino si contano a parte: non appartengono a un reparto.

**Confronti**
- *Stesso prodotto*: lo stesso prodotto in supermercati diversi, o in formati diversi nello stesso supermercato (gnocchi da 500 g e da 800 g). Il peso letto dalla bilancia non fa un formato nuovo.
- *Per tipologia*: prodotti diversi della stessa famiglia (le birre, gli yogurt greci), in tutti i supermercati o in uno solo.
- Si confronta sempre il **prezzo pieno** per kg, litro o pezzo, dall'ultimo acquisto; accanto il prezzo pagato quando c'era uno sconto, e una nota quando con lo sconto vincerebbe un altro. Con più acquisti dello stesso prodotto compare l'andamento del prezzo.

## Provarla sul computer

```bash
cd app && npm install && npm run dev
npm test
```

## Aprire uno scontrino da un link

Il kakebo apre il dettaglio di una spesa con un link così:

```
https://stefanopirone.github.io/agora/#spesa?data=2026-12-05&negozio=oasi&importo=82.99
```

`data` e `negozio` (l'id della catena) bastano quando quel giorno c'è un solo scontrino della catena; `importo` sceglie tra più scontrini e può essere il totale o la parte pagata con un metodo (bancomat o buoni pasto). Se nei dati del telefono lo scontrino non c'è, l'app lo dice. In alto c'è anche il link di ritorno al kakebo.
