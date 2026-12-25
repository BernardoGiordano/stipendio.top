# Stipendio.🔝

Il [calcolatore dello stipendio netto](https://stipendio.top) per lavoratori dipendenti privati in Italia.

Di calcolatori, o di strumenti che assolvono a questo scopo, ne esistono a decine. Tuttavia, la maggior parte di essi non espone in modo chiaro e trasparente le formule e i metodi di calcolo adottati, rendendo difficile per l'utente comprendere come viene determinato il proprio stipendio netto. Inoltre, la maggior parte di essi non sembra stare al passo con la costante evoluzione della normativa fiscale e previdenziale italiana.

Questo progetto, che rilascio con piacere sotto licenza open source, vuole mettere a disposizione di tutti un calcolatore trasparente, aggiornato e aggiornabile nel tempo.

Nota: questo progetto è stato scritto nel corso di un weekend tramite il parziale aiuto di Claude Code con modello Opus 4.5, per la raccolta e la rielaborazione delle fonti teoriche dalla rete e per una parte dell'implementazione.

## Funzionalità:

- Calcolo dello stipendio netto a partire dalla RAL (Retribuzione Annua Lorda), situazione familiare e da eventuali benefit, fringe benefit e rimborsi spese.
- Premi di risultato con imposta sostitutiva dell'1% entro 5.000 euro (L. 199/2025), conversione in welfare o previdenza complementare e decontribuzione per il coinvolgimento paritetico.
- Esonero IVS e Bonus mamme INPS per le lavoratrici madri.
- Fondi contrattuali dei principali CCNL (Commercio e Turismo, Dirigenti Terziario, Metalmeccanici, Dirigenti Industria), preset per i fondi pensione negoziali (Cometa, Fon.Te., Previndai) e fondi personalizzati con trattamento fiscale a scelta.
- Dettaglio di tutte le componenti del calcolo, con formule e spiegazioni.
- Calcolo differenziato per gli anni fiscali (2026 e, con valori provvisori, [2027](docs/anno-fiscale-2027.md)), preservando la retrocompatibilità. I moduli propongono solo gli anni con un calcolatore registrato. L'anno predefinito è l'ultimo con valori definitivi. Un link condiviso o un salvataggio con un anno non supportato mostra un avviso al posto del risultato e la funzione `calcolaStipendioNetto` lancia `AnnoFiscaleNonSupportatoError`, senza ripiegare sui parametri di un altro anno.
- Grafico Sankey per mostrare l'incidenza di ogni componente sul totale percepito.
- Grafico a gradiente per visualizzare la proiezione dello stipendio netto/percepito in funzione della RAL e dei parametri desiderati.
- Possibilità di salvare e condividere le impostazioni inserite nella form di calcolo in maniera completamente anonima (il sito non memorizza nessuna informazione sulla vostra sessione e sui dati inseriti).

## Riferimenti e documentazione

I seguenti appunti raccolgono le principali formule per il calcolo dello stipendio netto di un lavoratore dipendente privato in Italia, includendo contributi, imposte, detrazioni e benefit.

Le note sono state prodotte e rielaborate da Claude Opus 4.5 a partire dalle fonti ufficiali e dal materiale reperibile su Internet.

Eventuali incongruenze, correzioni, imprecisioni o suggerimenti sono ben accetti e possono essere segnalati aprendo una issue su questa repo.

### Indice

**Dal lordo al netto**

| Documento                                                  | Contenuto                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------------ |
| [Contributi INPS](docs/contributi-inps.md)                 | Aliquote, soglie, massimale, agevolazioni per le lavoratrici madri |
| [IRPEF](docs/irpef.md)                                     | Scaglioni e formule di calcolo                                     |
| [Detrazioni fiscali](docs/detrazioni-fiscali.md)           | Lavoro dipendente, familiari a carico, oneri detraibili            |
| [Cuneo fiscale](docs/cuneo-fiscale.md)                     | Indennità esente e ulteriore detrazione                            |
| [Trattamento integrativo](docs/trattamento-integrativo.md) | Condizioni e verifica di capienza                                  |
| [Addizionali](docs/addizionali.md)                         | Regole regionali e comunali                                        |
| [Mensilità](docs/mensilita.md)                             | Mensilità ordinaria, tredicesima e quattordicesima                 |
| [Sequenza di calcolo](docs/sequenza-di-calcolo.md)         | Ordine completo dei passaggi                                       |

**Benefit, premi e fondi**

| Documento                                                            | Contenuto                                         |
| -------------------------------------------------------------------- | ------------------------------------------------- |
| [Fringe benefit](docs/fringe-benefit.md)                             | Soglie di esenzione e auto aziendale              |
| [Rimborsi spese](docs/rimborsi-spese.md)                             | Trasferte, trasfertisti, rimborso chilometrico    |
| [Benefit non tassati](docs/benefit-non-tassati.md)                   | Welfare, buoni pasto, affitto dei neoassunti 2025 |
| [Fondi contrattuali](docs/fondi-contrattuali.md)                     | Contributi per CCNL e trattamento fiscale         |
| [Previdenza complementare](docs/previdenza-complementare.md)         | Deducibilità e preset dei fondi negoziali         |
| [Premi di risultato](docs/premi-di-risultato.md)                     | Imposta sostitutiva e conversione in welfare      |
| [Componenti con imposta sostitutiva](docs/componenti-sostitutive.md) | Rinnovi CCNL, turni, mance e turismo              |

**Situazioni specifiche**

| Documento                                                           | Contenuto                                          |
| ------------------------------------------------------------------- | -------------------------------------------------- |
| [Casi particolari](docs/casi-particolari.md)                        | Part-time, assunzione o cessazione in corso d'anno |
| [Regimi per il rientro in Italia](docs/regimi-rientro.md)           | Impatriati, docenti e ricercatori                  |
| [Borse di studio](docs/borse-di-studio.md)                          | Borse post-laurea tassate, sommate allo stipendio  |
| [Borsa di studio come contratto](docs/borsa-di-studio-contratto.md) | Dottorato e specializzazione, esenti da IRPEF      |

**Datore e TFR**

| Documento                                  | Contenuto                                  |
| ------------------------------------------ | ------------------------------------------ |
| [Costo aziendale](docs/costo-aziendale.md) | Contributi datore, INAIL, TFR, esoneri     |
| [TFR netto](docs/tfr.md)                   | Rivalutazione e tassazione alla cessazione |

**Anni e fonti**

| Documento                                              | Contenuto                                  |
| ------------------------------------------------------ | ------------------------------------------ |
| [Anno fiscale 2027](docs/anno-fiscale-2027.md)         | Differenze dal 2026, con valori provvisori |
| [Riferimenti normativi](docs/riferimenti-normativi.md) | Leggi, circolari e risoluzioni             |

### Formula Generale

```
STIPENDIO NETTO = Imponibile + Mance agevolate − Contributi INPS − IRPEF Finale − Imposte Sostitutive − Addizionali − Contributi obbligatori per qualifica + Bonus
```

Dove:

- `IMPONIBILE = RAL + Retribuzione Variabile + Fringe Benefit Tassabili + Rimborsi Tassati + Benefit Eccedenti + Rimborso Affitto Neoassunti + Premio di Risultato in denaro + Maggiorazioni per turni + Mance ordinarie`
- Buoni acquisto, buoni carburante, buoni pasto oltre il limite e altri beni tassati entrano nell'imponibile ma non nel netto, perché non sono pagati in denaro. Lo stesso vale per l'auto aziendale.
- `IMPONIBILE IRPEF = IMPONIBILE − Contributi INPS − Contributi obbligatori per qualifica − Rimborso Affitto Neoassunti Esente − Quote a imposta sostitutiva già incluse nell'imponibile`
- `IRPEF NETTA = IRPEF Lorda − Detrazioni Lavoro − Detrazioni Familiari − Altre Detrazioni`
- `IRPEF FINALE = MAX(0, IRPEF Netta − Detrazione Cuneo Fiscale)`
- `BONUS = Indennità Cuneo Fiscale + Trattamento Integrativo + Trattamento Integrativo Speciale Turismo`

Il **Totale percepito** include anche le componenti esenti e i buoni o beni tassati, che non arrivano in denaro:

```
TOTALE PERCEPITO = Stipendio Netto + Fringe Benefit Esenti + Buoni e Beni Tassati + Rimborsi Esenti + Welfare Esente + Rimborso Affitto Neoassunti Esente + Premio convertito in Welfare + Bonus mamme INPS
```

Il **Netto mensile** è quello della mensilità ordinaria, stimato sulla retribuzione fissa. Le detrazioni, i bonus e le addizionali sono ripartiti sulle dodici mensilità ordinarie. [Calcolo delle mensilità](docs/mensilita.md)

```
NETTO ANNUO = 12 × Netto Mensilità Ordinaria + (Mensilità − 12) × Netto Mensilità Aggiuntiva + Effetto Netto della Retribuzione Variabile
```

### Note Importanti

1. **Fringe Benefit a Soglia Secca:** Il superamento anche minimo della soglia rende tassabile l'**intero** importo, non solo l'eccedenza.

2. **Tracciabilità Rimborsi (2025):** I pagamenti per vitto, alloggio e taxi devono essere tracciabili per mantenere l'esenzione fiscale.

3. **Cuneo Fiscale vs Esonero Contributivo:** Dal 2025 il meccanismo è cambiato: non più riduzione contributi, ma indennità esente (≤€20k) o detrazione fiscale (€20k-€40k).

4. **Figli a Carico:** Le detrazioni per figli <21 anni sono sostituite dall'Assegno Unico INPS. Rimangono solo per figli 21-30 anni o disabili.

5. **Addizionali:** Variano significativamente per residenza. Verificare sempre le aliquote della propria regione e comune.

6. **Trattamento Integrativo:** Richiede verifica della "capienza fiscale". Non spetta automaticamente.

## Licenza

Questo progetto è rilasciato sotto la licenza GPLv3. Vedi il file [LICENSE](LICENSE) per i dettagli.

## Supporta

Se questo progetto ti è stato utile, o vuoi aiutare a mantenere il servizio online per tutti, considera di supportarlo con una donazione su [PayPal](https://www.paypal.com/paypalme/BernardoGiordano). Grazie!
