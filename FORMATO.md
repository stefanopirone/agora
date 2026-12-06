# Il formato `agora/1`

Agorà mostra un file JSON che si importa dal telefono (**Importa**). Il file resta solo lì, in IndexedDB: l'app è pubblica, gli scontrini no.

Il file si genera dal foglio dati con `npm run dal-foglio` (vedi il [README](README.md)), ma si può scrivere anche a mano o con un altro programma: basta rispettare quanto segue.

## Regole generali

- Importi in euro, numeri JSON con il punto decimale (`47.19`).
- Date `"AAAA-MM-GG"`, ore `"HH:MM"`.
- I campi in più si ignorano; quelli segnati *facoltativo* si possono omettere.

## Struttura

```json
{
  "formato": "agora/1",
  "generato": "2026-12-05T18:20:00.000Z",
  "negozi": [{ "id": "conad", "nome": "Conad" }],
  "reparti": [{ "id": "frutta-verdura", "nome": "Frutta e verdura" }],
  "prodotti": [
    { "id": "arance-bionde", "nome": "Arance bionde", "reparto": "frutta-verdura", "tipologia": "Agrumi", "unita": "kg" }
  ],
  "scontrini": [
    {
      "id": "S012",
      "data": "2026-12-05",
      "ora": "10:15",
      "negozio": "oasi",
      "puntoVendita": "Oasi",
      "indirizzo": "Via Roma 1",
      "citta": "Paese",
      "documento": "1234-0001",
      "totale": 120.5,
      "risparmio": 9.8,
      "articoli": 30,
      "nelKakebo": false,
      "pagamenti": [
        { "metodo": "Mastercard", "importo": 72.5, "buoniPasto": false },
        { "metodo": "buoni pasto", "importo": 48, "buoniPasto": true }
      ],
      "righe": [
        {
          "prodotto": "arance-bionde",
          "voce": "ARANCE BIONDE 8/9 KG.3",
          "marcaFormato": "Rete 3 kg, calibro 8/9",
          "pezzi": 1,
          "quantitaPerPezzo": 3,
          "prezzoUnitario": 4.29,
          "sconto": 1.3,
          "pagato": 2.99,
          "note": "Taglio prezzo −1,30"
        }
      ],
      "scontiTotale": [{ "descrizione": "Buono sconto cliente", "importo": -10 }]
    }
  ]
}
```

## I campi

### Archivio

| Campo | Tipo | |
| --- | --- | --- |
| `formato` | `"agora/1"` | obbligatorio, sempre questo valore |
| `generato` | data e ora ISO 8601 | quando è stato prodotto il file |
| `negozi` | elenco di `{ id, nome }` | i supermercati; Conad, Lidl, Oasi, Tigre ed Eurospin ci sono sempre |
| `reparti` | elenco di `{ id, nome }` | pesce, carne, frutta e verdura, banco salumi e formaggi, colazione, dispensa, bevande, casalinghi |
| `prodotti` | elenco di prodotti | l'anagrafica |
| `scontrini` | elenco di scontrini | obbligatorio |

### Prodotto

| Campo | Tipo | |
| --- | --- | --- |
| `id` | testo | il nome in minuscolo, senza accenti, con i trattini (`yogurt-greco-0-al-caffe`) |
| `nome` | testo | il nome generico usato per i confronti tra supermercati ("Yogurt greco 0% al caffè") |
| `reparto` | id di un reparto, o `null` | |
| `tipologia` | testo o `null` | il gruppo per i confronti per categoria: "Birra", "Yogurt greco", "Branzino intero" |
| `unita` | `"kg"`, `"l"` o `"pz"` | come si confronta il prezzo: al kg, al litro o al pezzo |

### Scontrino

| Campo | Tipo | |
| --- | --- | --- |
| `id` | testo | obbligatorio, unico (`S001`) |
| `data` | `"AAAA-MM-GG"` | obbligatorio |
| `negozio` | id di un negozio | obbligatorio |
| `totale` | numero | obbligatorio: il totale complessivo, sconti compresi |
| `ora` | `"HH:MM"` | facoltativo |
| `puntoVendita`, `documento` | testo | facoltativi: il nome del negozio com'è sullo scontrino, il numero del documento |
| `indirizzo`, `citta` | testo | facoltativi: distinguono i **punti vendita** della stessa catena (due Conad in posti diversi sono due punti vendita, con prezzi propri). Senza, lo scontrino vale per la catena |
| `risparmio` | numero | facoltativo: il "hai risparmiato" stampato sullo scontrino |
| `articoli` | numero | facoltativo: gli articoli secondo lo scontrino |
| `nelKakebo` | vero/falso | facoltativo: se la spesa è già registrata nel kakebo |
| `pagamenti` | elenco di `{ metodo, importo, buoniPasto }` | come si è pagato; i buoni pasto si contano a parte |
| `righe` | elenco di righe | può essere vuoto |
| `scontiTotale` | elenco di `{ descrizione, importo }` | sconti sul totale, con importo negativo |

La somma di `righe[].pagato` e di `scontiTotale[].importo` deve fare `totale`.

### Riga

| Campo | Tipo | |
| --- | --- | --- |
| `prodotto` | id di un prodotto | |
| `voce` | testo | facoltativo: com'è scritta sullo scontrino |
| `marcaFormato` | testo | facoltativo: "Taddei 500 g", "Lattina 0,5 l" |
| `pezzi` | numero | quanti pezzi (2 yogurt, 10 lattine) |
| `quantitaPerPezzo` | numero o `null` | kg, litri o pezzi in un pezzo, nell'unità del prodotto; `null` se non si conosce |
| `prezzoUnitario` | numero | prezzo **pieno** di un pezzo |
| `sconto` | numero | sconto sulla riga, positivo; `0` se non c'è |
| `pagato` | numero | quanto si è pagato davvero: `pezzi × prezzoUnitario − sconto` |
| `note` | testo | facoltativo |

Dai campi della riga l'app ricava i due prezzi che usa nei confronti:

- **prezzo pieno** per unità = `prezzoUnitario ÷ quantitaPerPezzo`
- **prezzo pagato** per unità = `pagato ÷ (pezzi × quantitaPerPezzo)`

I confronti si fanno sul prezzo pieno; quando un prodotto vince solo grazie allo sconto, l'app lo dice.
