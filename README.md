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
- Calcolo differenziato per gli anni fiscali (2026 e, con valori provvisori, [2027](#anno-fiscale-2027-provvisorio)), preservando la retrocompatibilità. I moduli propongono solo gli anni con un calcolatore registrato. L'anno predefinito è l'ultimo con valori definitivi. Un link condiviso o un salvataggio con un anno non supportato mostra un avviso al posto del risultato e la funzione `calcolaStipendioNetto` lancia `AnnoFiscaleNonSupportatoError`, senza ripiegare sui parametri di un altro anno.
- Grafico Sankey per mostrare l'incidenza di ogni componente sul totale percepito.
- Grafico a gradiente per visualizzare la proiezione dello stipendio netto/percepito in funzione della RAL e dei parametri desiderati.
- Possibilità di salvare e condividere le impostazioni inserite nella form di calcolo in maniera completamente anonima (il sito non memorizza nessuna informazione sulla vostra sessione e sui dati inseriti).

## Riferimenti e documentazione

I seguenti appunti raccolgono le principali formule per il calcolo dello stipendio netto di un lavoratore dipendente privato in Italia, includendo contributi, imposte, detrazioni e benefit.

Le note sono state prodotte e rielaborate da Claude Opus 4.5 a partire dalle fonti ufficiali e dal materiale reperibile su Internet.

Eventuali incongruenze, correzioni, imprecisioni o suggerimenti sono ben accetti e possono essere segnalati aprendo una issue su questa repo.

### Indice

- [Formula Generale](#formula-generale)
- [Casi particolari: part-time, assunzione o cessazione in corso d'anno](#casi-particolari-part-time-assunzione-o-cessazione-in-corso-danno)
- [Componenti del Calcolo](#componenti-del-calcolo)
  - [Contributi INPS](#1-contributi-inps)
    - [Agevolazioni per le lavoratrici madri](#agevolazioni-per-le-lavoratrici-madri)
  - [IRPEF](#2-irpef)
  - [Detrazioni Fiscali](#3-detrazioni-fiscali)
  - [Cuneo Fiscale](#4-cuneo-fiscale)
  - [Trattamento Integrativo](#5-trattamento-integrativo)
  - [Addizionali Regionali e Comunali](#6-addizionali-regionali-e-comunali)
  - [Fringe Benefit](#7-fringe-benefit)
  - [Rimborsi Spese](#8-rimborsi-spese)
  - [Benefit Non Tassati](#9-benefit-non-tassati-welfare)
    - [Rimborso Affitto Neoassunti 2025](#rimborso-affitto-neoassunti-2025-l-2072024-art-1-c-386-389)
  - [Fondi Contrattuali (CCNL)](#10-fondi-contrattuali-ccnl)
  - [Previdenza Complementare](#11-previdenza-complementare-fondo-pensione-integrativo)
  - [Regimi per il rientro in Italia](#12-regimi-per-il-rientro-in-italia)
  - [Costo Aziendale](#13-costo-aziendale)
  - [Borse di Studio](#14-borse-di-studio-dottoratopost-laurea)
  - [Borsa di Studio come Tipo di Contratto](#15-borsa-di-studio-come-tipo-di-contratto-dottorato-di-ricerca)
  - [Mensilità Ordinaria, Tredicesima e Quattordicesima](#16-mensilità-ordinaria-tredicesima-e-quattordicesima)
  - [TFR Netto](#17-tfr-netto-tassazione-separata-e-rivalutazione)
  - [Premi di Risultato](#18-premi-di-risultato)
  - [Componenti con imposta sostitutiva](#19-componenti-con-imposta-sostitutiva)
- [Sequenza di Calcolo](#sequenza-di-calcolo)
- [Anno fiscale 2027 (provvisorio)](#anno-fiscale-2027-provvisorio)
- [Riferimenti Normativi](#riferimenti-normativi)

---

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

Il **Netto mensile** è quello della mensilità ordinaria, stimato sulla retribuzione fissa. Le detrazioni, i bonus e le addizionali sono ripartiti sulle dodici mensilità ordinarie. [Calcolo delle mensilità](#16-mensilità-ordinaria-tredicesima-e-quattordicesima)

```
NETTO ANNUO = 12 × Netto Mensilità Ordinaria + (Mensilità − 12) × Netto Mensilità Aggiuntiva + Effetto Netto della Retribuzione Variabile
```

---

### Casi particolari: part-time, assunzione o cessazione in corso d'anno

- Se lavori **part-time**, inserisci la RAL effettiva del contratto. Per esempio, per un part-time al 60% con un lordo fisso di €18.000 per tutto l'anno, inserisci **€18.000** e **365 giorni**. In questo esempio l'equivalente a tempo pieno è €30.000.
- Se il rapporto **inizia o finisce in corso d'anno**, inserisci nel campo RAL il lordo fisso percepito nell'anno per quel periodo. Per esempio, per un rapporto dal 1° luglio al 31 dicembre 2026 con €12.000 di lordo fisso, inserisci **€12.000** e **184 giorni**.
- Per ciascun **familiare a carico**, indica i mesi dell'anno in cui è stato fiscalmente a carico. Indica **12 mesi** se lo è stato tutto l'anno, anche se il rapporto di lavoro è durato meno. [Agenzia delle Entrate, Familiari a carico](https://infoprecompilata.agenziaentrate.gov.it/portale/semplificata-mod-familiari)

In **Giorni lavorati** conta i giorni di calendario del rapporto nell'anno, dal primo all'ultimo incluso. Includi festivi, riposi settimanali e ferie retribuite. Sottrai le assenze senza diritto a retribuzione, come l'aspettativa non retribuita. Se hai una sola Certificazione Unica per il periodo, puoi usare il numero indicato al punto 6. [Agenzia delle Entrate, Giorni di lavoro](https://infoprecompilata.agenziaentrate.gov.it/portale/approfondimento-giorni-lavoro)

Il calcolatore usa questi giorni per la detrazione per lavoro dipendente e il trattamento integrativo. Per il cuneo fiscale, rapporta l'ulteriore detrazione al periodo di lavoro oppure, se spetta l'indennità, usa i giorni per individuare la percentuale da applicare al reddito effettivo. [Cuneo fiscale](#4-cuneo-fiscale) · [Trattamento integrativo](#5-trattamento-integrativo)

Per un rapporto che copre solo una parte dell'anno, il **netto annuo** stima il totale del periodo inserito. Il **netto mensile** è una stima su dodici mensilità ordinarie. [Calcolo delle mensilità](#16-mensilità-ordinaria-tredicesima-e-quattordicesima)

---

### Componenti del Calcolo

#### 1. Contributi INPS

I contributi previdenziali a carico del lavoratore dipendente.

##### Aliquote

| Tipologia                               | Aliquota |
| --------------------------------------- | -------- |
| Base (aziende ≤15 dipendenti)           | 9,19%    |
| Con CIGS (aziende >15 dipendenti)       | 9,49%    |
| Apprendisti                             | 5,84%    |
| Contributo aggiuntivo (oltre 1ª fascia) | +1,00%   |

##### Soglie e Massimali

| Parametro                                   | Valore 2026 |
| ------------------------------------------- | ----------- |
| Soglia contributo aggiuntivo 1%             | €56.224     |
| Massimale contributivo (iscritti post-1996) | €122.295    |
| Minimale giornaliero                        | €58,13      |

> Fonte: [Circolare INPS n. 6 del 30 gennaio 2026](https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.02.lavoratori-dipendenti-limite-minimo-di-retribuzione-giornaliera-2026.html), valori in vigore dal 1° gennaio 2026.

##### Formula

```
Contributi Base = Imponibile Previdenziale × Aliquota

Se Imponibile > Soglia Aggiuntivo:
    Contributo Aggiuntivo = (Imponibile − Soglia) × 1%

Totale Contributi = Contributi Base + Contributo Aggiuntivo − Esonero IVS Lavoratrici Madri
```

##### Agevolazioni per le lavoratrici madri

- L'esonero IVS per almeno tre figli si applica dal 2024 al 2026 alle dipendenti a tempo indeterminato, incluse le apprendiste, fino al mese in cui il figlio più piccolo compie 18 anni. Riduce i contributi IVS fino a 250 euro al mese e aumenta l'imponibile IRPEF. Per la stima, ogni mensilità aggiuntiva condivide il tetto con una mensilità ordinaria distinta. Nei periodi parziali, il calcolo usa mesi interi e ripartisce proporzionalmente la quota delle mensilità aggiuntive. [Circolare INPS 27/2024](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2024/01/Circolare_14458/Allegati/14718_Circolare-numero-27-del-31-01-2024.pdf)
- Il Bonus mamme spetta se la somma dei redditi da lavoro rilevanti ai fini delle imposte non supera 40.000 euro. Il calcolatore somma il reddito di lavoro dipendente al netto dei contributi, il premio di risultato a imposta sostitutiva e gli altri redditi da lavoro indicati. Le somme esenti, come buoni pasto, fringe benefit e welfare, non contano. Con due figli spetta fino al mese del decimo compleanno del più piccolo. Con almeno tre figli spetta fino al mese del diciottesimo compleanno del più piccolo, per i mesi senza contratto a tempo indeterminato. L'INPS eroga 40 euro per mese spettante nel 2025 e 60 nel 2026. Il bonus entra nel totale percepito come somma esente. Il percepito mensile ne mostra la media su 12 mesi. [Circolare INPS 139/2025](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2025/10/Circolare_15059/Allegati/16384_Circolare-numero-139-del-28-10-2025.pdf) · [Circolare INPS 106/2026](https://www.inps.it/it/it/inps-comunica/atti/circolari-messaggi-e-normativa/dettaglio.circolari-e-messaggi.2026.10.circolare-numero-106-del-16-10-2026_16394.html)

---

#### 2. IRPEF

L'Imposta sul Reddito delle Persone Fisiche è calcolata per scaglioni progressivi.

##### Scaglioni 2026

| Scaglione | Reddito           | Aliquota |
| --------- | ----------------- | -------- |
| 1°        | Fino a €28.000    | 23%      |
| 2°        | €28.001 − €50.000 | **33%**  |
| 3°        | Oltre €50.000     | 43%      |

##### Formule di Calcolo Rapido

**2026:**

```
Se RC ≤ €28.000:
    IRPEF = RC × 23%

Se €28.000 < RC ≤ €50.000:
    IRPEF = €6.440 + (RC − €28.000) × 33%

Se RC > €50.000:
    IRPEF = €13.700 + (RC − €50.000) × 43%
```

> **RC** = Reddito Complessivo (Imponibile IRPEF)

---

#### 3. Detrazioni Fiscali

##### 3.1 Detrazioni Lavoro Dipendente (art. 13 TUIR)

| Fascia di Reddito | Formula                                      |
| ----------------- | -------------------------------------------- |
| ≤ €15.000         | €1.955                                       |
| €15.001 − €28.000 | €1.910 + €1.190 × [(€28.000 − RC) / €13.000] |
| €28.001 − €50.000 | €1.910 × [(€50.000 − RC) / €22.000]          |
| > €50.000         | €0                                           |

**Maggiorazione:** +€65 per redditi tra €25.001 e €35.000, non rapportata al periodo di lavoro (Circ. AdE 4/E/2022, par. 1.2)

Nel calcolo annuo la detrazione è il maggiore tra l'importo ragguagliato ai giorni (`Detrazione × Giorni lavorati / 365`) e il minimo applicabile, con l'eventuale maggiorazione. Fino a €15.000 di reddito complessivo il minimo è €1.380 se almeno un rapporto è a tempo determinato e €690 negli altri casi. La detrazione riduce l'IRPEF fino a capienza dell'imposta lorda. [Art. 13, comma 1, TUIR](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=13&atto.codiceRedazionale=086U0917&atto.dataPubblicazioneGazzetta=1986-12-31)

Per stimare le ritenute di un rapporto breve, usa i dati a disposizione del datore e attiva **Ragguaglia il minimo della detrazione come in busta paga** se il datore applica il minimo in proporzione ai giorni. Per 90 giorni a termine e un reddito complessivo fino a €15.000, la detrazione ragguagliata è €482,05. Il minimo intero di €1.380 può essere riconosciuto in busta se dichiari di avere solo il reddito erogato dal datore, in conguaglio su richiesta oppure in dichiarazione, secondo i dati disponibili e la capienza. [Agenzia delle Entrate, Circolare 15/E/2007, § 2.3](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7BD20F6A55-3E47-44DC-A55F-A88025D3249C%7D)

Per il calcolo fiscale con più rapporti, indica il loro imponibile in **Redditi di altri rapporti di lavoro** e segnala se almeno uno è a termine. In **Giorni aggiuntivi** conta i giorni utili alla detrazione che si aggiungono a quelli del rapporto principale. Ogni giorno di sovrapposizione conta una volta sola, fino a 365 giorni complessivi. Le imposte sono calcolate sul reddito complessivo e la stima dello stipendio usa la retribuzione e i contributi del rapporto principale. [Agenzia delle Entrate, Istruzioni di liquidazione del 730/2025, § 18.9.1](https://www.fiscoetasse.com/files/19794/allegato-c-circolare-liquidazione-730-2025.pdf#page=314) · [Agenzia delle Entrate, Lavoro dipendente e pensioni](https://infoprecompilata.agenziaentrate.gov.it/portale/semplificata-mod-lavoro-dipendente-e-pensioni)

##### 3.2 Detrazioni Carichi Familiari

###### Coniuge a Carico

| Fascia di Reddito            | Formula                           |
| ---------------------------- | --------------------------------- |
| Fino a €15.000               | €800 − €110 × (RC / €15.000)      |
| Oltre €15.000 fino a €40.000 | €690 + maggiorazioni              |
| Oltre €40.000 fino a €80.000 | €690 × [(€80.000 − RC) / €40.000] |
| Oltre €80.000                | €0                                |

| Reddito complessivo          | Maggiorazione |
| ---------------------------- | ------------- |
| Oltre €29.000 fino a €29.200 | €10           |
| Oltre €29.200 fino a €34.700 | €20           |
| Oltre €34.700 fino a €35.000 | €30           |
| Oltre €35.000 fino a €35.100 | €20           |
| Oltre €35.100 fino a €35.200 | €10           |

Ogni fascia comprende l'estremo superiore: a €29.000 la detrazione è €690, da €29.000,01 è €700. [Art. 12, comma 1, lett. a e b, TUIR](https://www.normattiva.it/uri-res/N2Ls?urn:nir:presidente.repubblica:decreto:1986-12-22;917~art12!vig=2026-11-30)

###### Figli a Carico (dal 2025)

La detrazione spetta per i figli fiscalmente a carico dai 21 ai 29 anni. Dai 30 anni spetta in caso di disabilità accertata. [Art. 12, comma 1, lett. c, TUIR](https://www.normattiva.it/uri-res/N2Ls?urn:nir:presidente.repubblica:decreto:1986-12-22;917~art12!vig=2026-11-30)

```
Detrazione annua per figlio = €950 × MAX(0, (Coefficiente − RC) / Coefficiente)
Coefficiente = €95.000 + €15.000 × (N. figli con diritto alla detrazione − 1)
```

Il coefficiente è comune a tutti i figli che soddisfano i requisiti per almeno un mese nell'anno, a prescindere dalla quota di detrazione attribuita al genitore. Con un figlio a carico di 25 anni e uno di 18 anni, il coefficiente è €95.000. [Istruzioni di liquidazione del 730/2026, § 19.7.1](https://www.agenziaentrate.gov.it/portale/documents/20143/9772565/Allegato+C+-+Circolare+di+liquidazione+mod+730+2026_agg_12_05_2026.pdf/bae8856c-0022-a0d9-5acc-2f894029e56d?t=1778603298571#page=333)

Se l'altro genitore manca o non ha riconosciuto i figli, oppure i figli sono adottivi, affidati o affiliati del solo contribuente, e il contribuente non è coniugato o è legalmente ed effettivamente separato, al primo figlio spetta la detrazione per il coniuge, se più conveniente. Attiva **Primo figlio in mancanza del coniuge** in **Figli a carico**: il calcolatore la applica al figlio più grande con diritto alla detrazione, rapportata ai suoi mesi e alla sua quota, e lo conta nel coefficiente degli altri figli. Con un figlio di 25 anni e €40.000 di reddito, la detrazione passa da €550 a €690. [Art. 12, comma 1, lett. c, TUIR](https://www.normattiva.it/uri-res/N2Ls?urn:nir:presidente.repubblica:decreto:1986-12-22;917~art12!vig=2026-11-30)

Dal 1° marzo 2022 il D.Lgs. 230/2021 ha soppresso la maggiorazione di €200 per ciascun figlio in presenza di più di tre figli a carico e quella di €400 per i figli con disabilità. I figli sotto i 21 anni possono essere fiscalmente a carico ai fini di altre agevolazioni. [D.Lgs. 230/2021, art. 10](https://www.gazzettaufficiale.it/eli/id/2021/12/30/21G00252/sg) · [Circolare AdE 4/E/2022, § 1.4](https://www.difesa.it/assets/allegati/29488/ade_circolare_n.4_del_18_febbraio_2022_tassazione_irpef.pdf#page=23)

###### Ascendenti a Carico (conviventi)

```
Detrazione = €750 × [(€80.000 − RC) / €80.000] × Quota
```

La detrazione si ripartisce pro quota tra coloro che ne hanno diritto: indica la quota in **A carico**. Se due figli sostengono in parti uguali lo stesso genitore convivente, con €40.000 di reddito spettano €187,50 a ciascuno anziché €375. [Art. 12, comma 1, lett. d, TUIR](https://www.normattiva.it/uri-res/N2Ls?urn:nir:presidente.repubblica:decreto:1986-12-22;917~art12!vig=2026-11-30)

###### Familiari Residenti all'Estero

Dal 2025 le detrazioni per carichi di famiglia non spettano per i familiari residenti all'estero ai contribuenti senza cittadinanza italiana, di uno Stato UE o dello Spazio economico europeo. Restano le detrazioni per i familiari residenti in Italia, e i limiti di reddito per essere a carico sono gli stessi. Segna **Residente all'estero** sul familiare e indica la cittadinanza nella riga **Familiari residenti all'estero**. Senza detrazione, il figlio residente all'estero non conta nel coefficiente degli altri figli. [L. 207/2024, art. 1, c. 11](https://www.normattiva.it/eli/id/2024/12/31/24G00229/CONSOLIDATED/20251219)

###### Rapporto ai Mesi

Le detrazioni per coniuge, figli e ascendenti sono rapportate a mese e competono dal mese in cui si verificano a quello in cui cessano le condizioni (art. 12, c. 3, TUIR):

```
Detrazione Effettiva = Detrazione × (Mesi a Carico / 12)
```

###### Limiti di Reddito per Essere a Carico

| Familiare       | Limite Reddito |
| --------------- | -------------- |
| Coniuge / Altri | €2.840,51      |
| Figli ≤ 24 anni | €4.000,00      |
| Figli > 24 anni | €2.840,51      |

##### 3.3 Detrazioni per oneri (artt. 15 e 16-ter TUIR)

In **Altri redditi e detrazioni**, aggiungi le spese per categoria. Inserisci la spesa o la rata annua ammissibile dopo le franchigie e i limiti specifici della singola agevolazione. Per le detrazioni escluse da tutte le riduzioni, come quelle per spese sanitarie, o per gli importi già calcolati, inserisci direttamente la detrazione dall’IRPEF.

1. Dal 2025, oltre €75.000 di reddito di riferimento, il massimale di spesa è pari a €14.000 fino a €100.000 di reddito e a €8.000 oltre, moltiplicati per il coefficiente familiare. Il coefficiente è 0,50 senza figli, 0,70 con uno, 0,85 con due e 1 con almeno tre figli o almeno un figlio con disabilità. Contano i figli fiscalmente a carico di ogni età, anche per parte dell’anno. Nel massimale il calcolatore dà precedenza alle aliquote di detrazione più alte, come nella precompilata. [Agenzia delle Entrate, circolare 6/E](https://def.finanze.it/DocTribFrontend/getContent.do?id=%7B78575186-A645-49A5-BB54-4A0B6C37416A%7D) · [Riordino nella precompilata](https://infoprecompilata.agenziaentrate.gov.it/portale/riordino-detrazioni3)
2. Oltre €120.000, le detrazioni soggette all’art. 15, comma 3-bis, si riducono in proporzione a `(240.000 − reddito) / 120.000` e si azzerano da €240.000. Gli interessi ammissibili sui mutui conservano la detrazione dopo l’eventuale massimale di spesa. [Agenzia delle Entrate, circolare 6/E](https://def.finanze.it/DocTribFrontend/getContent.do?id=%7B78575186-A645-49A5-BB54-4A0B6C37416A%7D)
3. Dal 2026, oltre €200.000, si sottraggono fino a €440 dal totale delle detrazioni residue per oneri al 19% (escluse le spese sanitarie), donazioni ai partiti politici e premi assicurativi per rischio calamità associati alla cessione del Superbonus. [Legge 199/2025, art. 1, comma 4](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.codiceRedazionale=25G00212&atto.dataPubblicazioneGazzetta=2025-12-30)

Nel dettaglio IRPEF sono riportati il massimale di spesa e le riduzioni delle detrazioni. I valori già presenti nei link condivisi e nei salvataggi rimangono detrazioni già calcolate.

---

#### 4. Cuneo Fiscale

Il cuneo fiscale 2025 sostituisce l'esonero contributivo 6-7% con un sistema duale.

##### Per Redditi ≤ €20.000: Indennità Esente

L'indennità spetta se il reddito complessivo effettivo non supera €20.000.

| Reddito di lavoro dipendente annualizzato | Percentuale |
| ----------------------------------------- | ----------- |
| ≤ €8.500                                  | 7,1%        |
| > €8.500 e ≤ €15.000                      | 5,3%        |
| > €15.000                                 | 4,8%        |

```
Indennità = Reddito Lavoro Dipendente × Percentuale
```

> L'indennità è **esente** da IRPEF e contributi. La fascia percentuale si individua sul reddito di lavoro dipendente rapportato all'intero anno (`Reddito × 365 / Giorni Lavorati`). La percentuale si applica al reddito di lavoro dipendente effettivo. [L. 207/2024, art. 1, commi 4–5](https://www.normattiva.it/eli/id/2024/12/31/24G00229/ORIGINAL)

##### Per Redditi €20.001 − €40.000: Detrazione Fiscale

| Fascia di Reddito | Detrazione                         |
| ----------------- | ---------------------------------- |
| €20.001 − €32.000 | €1.000                             |
| €32.001 − €40.000 | €1.000 × [(€40.000 − RC) / €8.000] |

> La detrazione opera **fino a concorrenza** dell'imposta lorda ed è rapportata al periodo di lavoro: `Detrazione Effettiva = Detrazione × (Giorni Lavorati / 365)` (art. 1, c. 6, L. 207/2024).

---

#### 5. Trattamento Integrativo

Ex "Bonus Renzi" - Importo massimo: **€1.200/anno** (€100/mese)

##### Condizioni di Spettanza

| Fascia di Reddito | Condizione                                 | Importo                |
| ----------------- | ------------------------------------------ | ---------------------- |
| ≤ €15.000         | IRPEF lorda da lavoro > soglia di capienza | Fino a €1.200          |
| €15.001 − €28.000 | Detrazioni ammesse > IRPEF lorda           | MIN(€1.200, Eccedenza) |
| > €28.000         | —                                          | Non spetta             |

Nella fascia fino a €15.000 l'IRPEF lorda è calcolata sui soli redditi di lavoro dipendente e assimilati. La soglia di capienza è il maggiore tra `(€1.955 − €75) × Giorni Lavorati / 365` e il minimo applicabile. Se l'IRPEF lorda da lavoro supera la soglia, l'importo spettante è `€1.200 × Giorni Lavorati / 365`. Nella fascia da €15.001 a €28.000 si usa l'IRPEF lorda ordinaria. [D.L. 3/2020, art. 1](https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legge:2020-02-05;3~art1) · [Agenzia delle Entrate, Circolare 2/E/2024, § 1.3](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7B23D0BF97-6D5F-4E15-94C6-1ACE353AED90%7D)

Nella seconda fascia concorrono le detrazioni per lavoro dipendente e familiari a carico, gli interessi detraibili su prestiti agrari e mutui per l’abitazione principale contratti entro il 31 dicembre 2021 e le rate di detrazione ammesse per spese sostenute e rateizzate entro la stessa data. In **Altri redditi e detrazioni**, inserisci la quota di detrazione dell’anno simulato nel campo **Rate di detrazioni per spese fino al 2021**, ad esempio per una ristrutturazione. Sposta qui le rate ammesse già inserite tra le altre detrazioni. [D.L. 3/2020, art. 1](https://www.normattiva.it/eli/id/2020/02/05/20G00013/CONSOLIDATED)

---

#### 6. Addizionali Regionali e Comunali

Le addizionali regionale e comunale sono dovute solo se l'IRPEF annuale, al netto delle detrazioni, risulta dovuta (art. 50, comma 2, D.Lgs. 446/1997; art. 1, comma 4, D.Lgs. 360/1998). Nel calcolo si considera l'IRPEF finale, dopo anche la detrazione aggiuntiva del cuneo fiscale: se è pari a zero, entrambe le addizionali sono pari a zero.

##### Addizionale Regionale

Calcolata sull'imponibile IRPEF con aliquote ordinarie variabili per regione. [Elenco MEF 2026, aggiornato il 19/06/2026](https://www1.finanze.gov.it/finanze2/dipartimentopolitichefiscali/fiscalitalocale/addregirpef/download/tabella.htm)

| Regione        | Aliquota Min | Aliquota Max |
| -------------- | ------------ | ------------ |
| Lombardia      | 1,23%        | 1,73%        |
| Lazio          | 1,73%        | 3,33%        |
| Campania       | 1,73%        | 3,33%        |
| Piemonte       | 1,62%        | 3,33%        |
| Veneto         | 1,23%        | 1,23%        |
| Emilia-Romagna | 1,33%        | 3,33%        |
| Molise         | 2,03%        | 3,63%        |
| Puglia         | 1,33%        | 3,33%        |
| Toscana        | 1,42%        | 3,33%        |

Agevolazioni regionali applicate:

- **Valle d'Aosta:** esenzione fino a €15.000 di imponibile
- **Friuli Venezia Giulia:** 0,70% sull'intero imponibile fino a €15.000, oltre 1,23% sull'intero imponibile
- **Lazio:** 1,73% sull'intero imponibile fino a €28.000, detrazione di €60 tra €28.001 e €30.000
- **Umbria:** 1,23% sull'intero imponibile fino a €28.000; oltre tale limite, aliquote progressive 1,73%, 3,02%, 3,12% e 3,33%, con detrazione di €150 tra €28.001 e €50.000
- **Trento:** deduzione di €30.000 fino a €30.000 di imponibile, detrazione di €246 per figlio a carico fino a €50.000
- **Bolzano:** detrazione base di €430,50 e di €340 per figlio a carico fino a €90.000, detrazione supplementare fino a €125 oltre €50.000. Il limite di €90.000 include cedolare secca, mance con imposta sostitutiva e regime forfettario
- In **Veneto** si applica lo 0,90% fino a €50.000 di imponibile per i contribuenti con disabilità o con un familiare con disabilità fiscalmente a carico. [MEF Veneto](https://www1.finanze.gov.it/finanze2/dipartimentopolitichefiscali/fiscalitalocale/addregirpef/addregirpef.php?anno=2026&reg=21)
- Nelle **Marche** si applica l'1,23% fino a €50.000 di imponibile per chi ha almeno un figlio con disabilità fiscalmente a carico. [MEF Marche](https://www1.finanze.gov.it/finanze2/dipartimentopolitichefiscali/fiscalitalocale/addregirpef/addregirpef.php?anno=2026&reg=11)

In Veneto e nelle Marche, se la stessa persona è fiscalmente a carico di più contribuenti, la soglia si applica alla somma dei loro imponibili annui. Per verificare l'agevolazione nel calcolatore, indica la somma degli imponibili degli altri contribuenti. L'agevolazione si calcola sul tuo imponibile.

Le detrazioni per figli sono proporzionate alla percentuale e ai mesi di carico.

> Trattenuta in 11 rate mensili (gennaio-novembre dell'anno successivo)

##### Addizionale Comunale

- **Range:** 0% − 0,8%
- **Delibere:** vale l'ultima delibera pubblicata dal MEF, anche di un anno precedente se il comune non ne ha adottate di nuove. Se il comune non applica o non ha mai istituito l'addizionale, l'aliquota è 0%. Una delibera adottata oltre il termine (nota MEF "inapplicabile") vale dall'anno successivo.
- **Esenzioni:** variabili per comune (es. Roma: esenzione ≤€14.000). Il calcolatore applica tre tipi di soglia:
  - generale, per qualsiasi reddito;
  - riservata ai redditi di lavoro dipendente, assimilati e pensione. Vale se non indichi altri redditi, cedolare secca o reddito forfettario. I redditi di altri rapporti di lavoro non la escludono;
  - per le famiglie con un numero minimo di figli a carico, con l'aumento previsto per ogni figlio in più.

  Le esenzioni con altri requisiti, come età, ISEE, disabilità o cassa integrazione, non sono applicate. L'importatore dei dati MEF le segnala.

- **Trattenuta:** Acconto 30% (9 rate mar-nov) + Saldo 70% (11 rate gen-nov anno successivo)

---

#### 7. Fringe Benefit

Compensi in natura erogati dal datore di lavoro.

##### Soglie di Esenzione (2025-2027)

| Condizione           | Soglia |
| -------------------- | ------ |
| Senza figli a carico | €1.000 |
| Con figli a carico   | €2.000 |

> ⚠️ **Sistema a soglia secca:** se superata anche di €0,01, **tutto** l'importo diventa imponibile.

##### Tipologie Incluse nella Soglia

- Buoni acquisto / spesa
- Buoni carburante
- Rimborso utenze domestiche (acqua, luce, gas)
- Rimborso affitto prima casa
- Rimborso interessi mutuo prima casa
- Auto aziendale uso promiscuo
- Telefono, PC, alloggio

##### Buoni e Rimborsi Oltre Soglia

La forma di erogazione non cambia imposte e contributi, ma cambia il netto in busta. I rimborsi (utenze, affitto, interessi del mutuo) sono denaro ed entrano nel netto. Buoni acquisto, buoni carburante e altri beni sono percepiti a parte: in busta restano solo le trattenute, e il valore compare nel totale percepito. A parità di €1.200 oltre soglia, il netto con i buoni è quindi più basso di €1.200.

##### Auto Aziendale Uso Promiscuo

**Formula:**

```
Valore auto = max(0, Costo €/km ACI × 15.000 km × Percentuale base
                    × Fattore anzianità × Fattore accessori × (Mesi / 12) − Trattenuta)
```

**Percentuali ordinarie per tipo di alimentazione**

| Alimentazione                        | Percentuale |
| ------------------------------------ | ----------- |
| Elettrico (BEV)                      | 10%         |
| Ibrido Plug-in (PHEV)                | 20%         |
| Altri (benzina, diesel, GPL, metano) | 50%         |

**Percentuali in salvaguardia per emissioni CO₂**

| Emissioni CO₂  | Percentuale |
| -------------- | ----------- |
| ≤ 60 g/km      | 25%         |
| 61 − 160 g/km  | 30%         |
| 161 − 190 g/km | 50%         |
| > 190 g/km     | 60%         |

La salvaguardia riguarda i veicoli concessi in uso promiscuo dal 1° luglio 2020 al 31 dicembre 2024 e quelli ordinati entro il 31 dicembre 2024 e concessi in uso promiscuo nel 2025. La percentuale CO₂ si applica anche se il veicolo è riassegnato a un altro dipendente.

- **Anzianità.** Il fattore passa da 1 a 1,50 dal 1° gennaio del sesto anno successivo a quello di prima immatricolazione.
- **Accessori e allestimenti.** Il fattore è 1,05 se il veicolo ha accessori o allestimenti fuori tabella ACI che il dipendente non ha acquistato direttamente, altrimenti è 1.
- **Trattenuta.** Si sottrae il totale trattenuto al dipendente nell’anno, inclusi gli importi addebitati per accessori e allestimenti.

Per i contratti ancora in corso stipulati entro il 30 giugno 2020 si applica la percentuale fissa del 30% senza le maggiorazioni del correttivo. [D.Lgs. 148/2026, art. 2](https://www.gazzettaufficiale.it/eli/id/2026/09/04/26A04702/SG) · [L. 160/2019, art. 1, c. 633, nella risoluzione 46/E](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7B31D30D20-87BF-4F37-912B-F04287131F5B%7D)

---

#### 8. Rimborsi Spese

##### Trasferte Fuori Comune

**Rimborso Forfettario (esente):**

| Destinazione | Importo Giornaliero |
| ------------ | ------------------- |
| Italia       | €46,48              |
| Estero       | €77,47              |

**Riduzioni con rimborso misto:**

- Vitto O alloggio rimborsati o forniti gratuitamente: −1/3 (€30,99 Italia, €51,65 estero)
- Vitto E alloggio rimborsati o forniti gratuitamente: −2/3 (€15,49 Italia, €25,82 estero)

I limiti ridotti sono arrotondati al centesimo, come i valori ufficiali.

**Indennità diversa dal limite:**

```
Esente = MIN(Indennità × Giorni, Limite × Giorni)
Tassata = Indennità × Giorni − Esente
```

La parte eccedente concorre all'imponibile IRPEF e previdenziale. Il calcolo si fa per gruppi di giorni con lo stesso trattamento, perché destinazione, importo e riduzione possono cambiare da una trasferta all'altra. Se l'indennità non è indicata, si assume pari al limite.

Nel sistema forfettario i rimborsi di vitto e alloggio sono tassati, anche se documentati e tracciabili (Circ. AE 15/E/2025): se sono previsti, il sistema da indicare è il misto.

**Rimborso Analitico:**
Totalmente esente se documentato e con pagamento tracciabile (dal 2025).

##### Trasfertisti (art. 51, c. 6, TUIR)

Il regime è alternativo a quello delle trasferte e si applica solo se ricorrono insieme tre condizioni (art. 7-quinquies D.L. 193/2016): il contratto o la lettera di assunzione non indicano la sede di lavoro, l'attività richiede la continua mobilità del dipendente e viene corrisposta un'indennità o maggiorazione in misura fissa, senza distinguere se la trasferta è avvenuta e dove. Se ne manca anche una sola si applica il comma 5 (Cass. SS.UU. 27093/2017).

```
Indennità imponibile IRPEF e INPS = Indennità annua × 50%
Indennità esente = Indennità annua × 50%
```

Non si applicano i limiti giornalieri né altre esclusioni: vitto, alloggio, trasporto e rimborsi chilometrici concorrono per intero all'imponibile, anche se pagati direttamente dall'azienda (Cass. 24148/2025). Le spese pagate dall'azienda non sono denaro percepito, quindi riducono il netto per le imposte e i contributi che generano.

L'indennità si indica oltre la RAL ed è considerata utile al TFR per intero, perché non occasionale (art. 2120, c. 2, c.c.), salvo diversa previsione del contratto collettivo.

##### Rimborso Chilometrico

L'indennità chilometrica per l'uso dell'auto propria è esente solo per le trasferte **fuori** dal comune sede di lavoro ed entro i limiti delle tariffe ACI (art. 51, c. 5, TUIR). Concorrono invece al reddito, e all'imponibile previdenziale, i rimborsi chilometrici per gli spostamenti nel comune e la quota eccedente le tariffe ACI: nel calcolo vanno indicati come "rimborso chilometrico imponibile".

##### Trasferte nel Comune

Dal 2025: spese di viaggio e trasporto (trasporto pubblico, taxi, NCC) esenti se documentate. Il rimborso chilometrico nel comune resta imponibile.

##### Obbligo Tracciabilità (dal 2025)

| Voce               | Tracciabilità Richiesta |
| ------------------ | ----------------------- |
| Vitto              | ✅ Sì                   |
| Alloggio           | ✅ Sì                   |
| Taxi / NCC         | ✅ Sì                   |
| Trasporto pubblico | ❌ No                   |
| Rimborso km        | ❌ No                   |

> ⚠️ Rimborsi non tracciabili diventano **imponibili** per il dipendente.

---

#### 9. Benefit Non Tassati (Welfare)

Voci completamente esenti o con limiti specifici (art. 51 comma 2 TUIR).

| Voce                                        | Limite Annuo  |
| ------------------------------------------- | ------------- |
| Previdenza complementare (da welfare)       | €5.300 (\*)   |
| Assistenza sanitaria integrativa            | €3.615,20 (†) |
| Buoni pasto cartacei                        | €4,00/giorno  |
| Buoni pasto elettronici (2025)              | €8,00/giorno  |
| Buoni pasto elettronici (dal 2026)          | €10,00/giorno |
| Abbonamento trasporto pubblico              | 100% esente   |
| Servizi welfare (asili, borse studio, ecc.) | 100% esenti   |

> Per i buoni pasto il limite annuo è la soglia giornaliera moltiplicata per i giorni di erogazione (default 220, modificabile nella form), assumendo buoni di pari importo giornaliero. La parte oltre il limite è tassata, ma resta un buono: riduce il netto delle sole trattenute e compare nel totale percepito.
>
> (\*) I contributi al fondo pensione versati dall'azienda tramite welfare sono gestiti nella [previdenza complementare](#11-previdenza-complementare-fondo-pensione-integrativo): concorrono al plafond di €5.300 insieme ai contributi di lavoratore e datore e non sono una trattenuta dal netto.
>
> (†) Il limite di €3.615,20 è unico per tutti i contributi a casse e fondi sanitari (art. 51, c. 2, lett. a, TUIR): l'assistenza sanitaria welfare lo condivide con i [fondi contrattuali sanitari](#limite-di-esenzione-dei-contributi-sanitari) (quota azienda e quota lavoratore). L'eccedenza è reddito imponibile IRPEF ma non entra in busta né nell'imponibile previdenziale (art. 12, c. 4, lett. f, L. 153/1969), e il datore versa su di essa il contributo di solidarietà del 10%.

##### Rimborso Affitto Neoassunti 2025 (L. 207/2024, art. 1, c. 386-389)

Le somme erogate o rimborsate dal datore per i **canoni di locazione** (da contratto registrato) e le **spese di manutenzione** dell'immobile preso in affitto nel comune di lavoro non concorrono a formare il reddito di lavoro dipendente, per i **primi due anni dalla data di assunzione**, entro il limite di **€5.000 per annualità**. È una misura distinta dal rimborso affitto dei [fringe benefit](#7-fringe-benefit): nel calcolo si attiva dalla sezione "Rimborso affitto neoassunti 2025", con l'importo annuo e la conferma dei requisiti.

**Requisiti (c. 387):**

| Requisito  | Condizione                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| Assunzione | Contratto a tempo indeterminato stipulato tra il 1° gennaio e il 31 dicembre 2025                    |
| Reddito    | Reddito di lavoro dipendente 2024 (anno precedente l'assunzione) non superiore a €35.000             |
| Residenza  | Trasferita nel comune di lavoro, distante più di 100 km dal comune di precedente residenza           |
| Documenti  | Autocertificazione della residenza nei 6 mesi precedenti l'assunzione (c. 389, art. 46 DPR 445/2000) |

**Trattamento nel calcolo:**

| Quota                              | IRPEF      | INPS (lavoratore e datore) | Ripartizione                      |
| ---------------------------------- | ---------- | -------------------------- | --------------------------------- |
| Entro €5.000 l'anno, con requisiti | Esente     | Imponibile                 | Voce esente, nel totale percepito |
| Eccedenza oltre €5.000             | Imponibile | Imponibile                 | Voce in busta, tassata            |
| Intero importo, senza requisiti    | Imponibile | Imponibile                 | Voce in busta, tassata            |

- **Franchigia, non soglia secca:** se il rimborso supera €5.000, solo l'eccedenza concorre al reddito (Circ. AdE 4/E/2025, par. 2.7). Diversamente dai fringe benefit, il superamento del limite non rende imponibile l'intero importo.
- **Contributi:** la non concorrenza al reddito "non rileva ai fini contributivi" (c. 386): l'intero rimborso, quota esente compresa, entra nell'imponibile previdenziale di lavoratore e datore (INPS, addizionale NASpI e INAIL) e sconta i contributi ordinari. Il netto in busta scende quindi dei contributi dovuti sulla quota esente, mentre il totale percepito sale dell'importo esente.
- **Limite per annualità:** i €5.000 valgono per ciascuno dei 24 mesi dall'assunzione, in due periodi di 12 mesi (es. assunzione il 1° ottobre 2025: dal 1° ottobre 2025 al 30 settembre 2026 e dal 1° ottobre 2026 al 30 settembre 2027). Le annualità non si cumulano: la quota non usata nel primo anno non aumenta il limite del secondo. Il calcolo, su base annua, applica il limite all'importo indicato.
- **Autonomia dai fringe benefit:** la misura è autonoma e cumulabile con la soglia di €1.000/€2.000 dei commi 390-391, anche per spese della stessa natura: il rimborso ai neoassunti non concorre alla soglia fringe benefit e un ulteriore rimborso affitto può restare esente come fringe benefit, fermo restando che il rimborso complessivo non può superare la spesa sostenuta.
- **Altre agevolazioni:** per le spese rimborsate non spettano la detrazione per canoni di locazione (art. 16 TUIR) né quelle per ristrutturazioni ed ecobonus; le somme rilevano ai fini ISEE e dell'accesso alle prestazioni previdenziali e assistenziali (c. 388).
- **Durata:** la Legge di Bilancio 2026 non ha esteso la misura alle assunzioni del 2026, ma chi è stato assunto nel 2025 ne beneficia per 24 mesi dall'assunzione, quindi anche nel 2026 e, per le assunzioni successive a gennaio, nel 2027.
- **Costo aziendale:** il rimborso è pagato dal datore e rientra per intero nel costo aziendale, insieme ai contributi datore dovuti su di esso.

> ℹ️ Fonti: art. 1, c. 386-389, L. 207/2024; Circolare Agenzia delle Entrate n. 4/E del 16 maggio 2025, par. 2.7 ("Misure fiscali per il welfare aziendale"); risposta a interpello n. 17/2025 (autocertificazione).

---

#### 10. Fondi Contrattuali (CCNL)

I CCNL prevedono fondi di previdenza, assistenza sanitaria e formazione finanziati con contributi fissi a carico del lavoratore e dell'azienda. Il calcolatore li raccoglie in una tabella per CCNL, con il trattamento fiscale di ciascuno, e permette di aggiungere **fondi personalizzati** per i contratti non coperti. I fondi pensione negoziali con contributi in percentuale (Cometa, Fon.Te., Previndai) sono invece preset della [previdenza complementare](#11-previdenza-complementare-fondo-pensione-integrativo).

##### Trattamento fiscale

| Trattamento              | Quota lavoratore                                                                            | Quota azienda                                                                     | Solidarietà 10% |
| ------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------- |
| Assistenza sanitaria     | Esclusa dall'imponibile IRPEF entro €3.615,20 complessivi (art. 51, c. 2, lett. a)          | Esente entro lo stesso limite; l'eccedenza è reddito imponibile IRPEF, non INPS   | Sì              |
| Previdenza complementare | Dedotta entro il plafond di €5.300 condiviso con il fondo pensione (art. 10, e-bis)         | Reddito del lavoratore, dedotto entro lo stesso plafond; l'eccedenza è imponibile | Sì              |
| Deducibile senza limite  | Dedotta per intero (fondo in squilibrio, art. 20, c. 7, D.Lgs. 252/2005), riduce il plafond | Non è reddito; non riduce il plafond (semplificazione, vedi Fondo Negri)          | Sì              |
| Non deducibile           | Trattenuta diretta dal netto, senza beneficio fiscale                                       | Solo un costo aziendale                                                           | No              |

In tutti i casi la quota lavoratore **non riduce l'imponibile previdenziale** (INPS) e la quota azienda è esclusa dall'imponibile previdenziale ma concorre al [costo aziendale](#13-costo-aziendale).

##### Limite di esenzione dei contributi sanitari

Contributi versati dal datore e dal lavoratore a casse e fondi sanitari non concorrono al reddito "per un importo non superiore complessivamente a euro 3.615,20" (art. 51, c. 2, lett. a, TUIR). Il limite è unico: lo condividono tutti i fondi sanitari selezionati (quota azienda e quota lavoratore) e l'assistenza sanitaria della sezione welfare.

```
Contributi sanitari = Σ quota azienda fondi sanitari (al netto delle quote solidali)
                    + Assistenza sanitaria welfare
                    + Σ quota lavoratore fondi sanitari
Esente              = MIN(Contributi sanitari, €3.615,20)
Eccedenza           = Contributi sanitari − Esente   → reddito imponibile IRPEF
```

Il limite è attribuito nell'ordine: quote azienda dei fondi, welfare, quote lavoratore. L'ordine non cambia l'imponibile (ogni euro oltre il limite è tassato una volta sola), ma decide quale voce compare come eccedente nel dettaglio. I contributi che l'azienda versa per prestazioni ad altri (gestione dirigenti pensionati, premio LTC, dirigenti disoccupati) non concorrono al limite del lavoratore in servizio (Ris. AE 78/E/2004, accordo CCNL Dirigenti Terziario 2022), ma restano un costo soggetto al contributo di solidarietà.

##### Tabella 2026

| Fondo                        | CCNL                | Lavoratore / anno            | Azienda / anno                                                              | Trattamento                           |
| ---------------------------- | ------------------- | ---------------------------- | --------------------------------------------------------------------------- | ------------------------------------- |
| Fondo EST                    | Commercio           | €24 (€2/mese)                | €156 (€13/mese, dal 1° aprile 2025)                                         | Assistenza sanitaria                  |
| Sanimpresa (Lazio)           | Terziario, Lazio    | —                            | €168 (€14/mese, dal 1° gennaio 2025)                                        | Assistenza sanitaria                  |
| Fondo Fast                   | Turismo             | €24 (€2/mese)                | €120 (€10/mese)                                                             | Assistenza sanitaria                  |
| Quas (quadri)                | Terziario, art. 105 | €56                          | €390 (€370 nel 2025) + €340 una tantum alla prima iscrizione, non calcolati | Assistenza sanitaria                  |
| Quadrifor (quadri)           | Terziario, art. 109 | €25                          | €50                                                                         | Non deducibile                        |
| Fondo Mario Negri            | Dirigenti Terziario | €1.184,49 (2% di €59.224,54) | €9.108,73 (12,86% + 2,52% di €59.224,54)                                    | Deducibile senza limite               |
| Fondo Antonio Pastore        | Dirigenti Terziario | €464,81                      | €4.856,45                                                                   | Non deducibile                        |
| CFMT                         | Dirigenti Terziario | €166                         | €276                                                                        | Non deducibile                        |
| FASDAC (Fondo Mario Besusso) | Dirigenti Terziario | €859,08 (1,87% di €45.940)   | €3.707,36 (5,29% + 2,78% di €45.940)                                        | Assistenza sanitaria                  |
| mètaSalute                   | Metalmeccanici      | —                            | €156 (€13/mese)                                                             | Assistenza sanitaria                  |
| FASI                         | Dirigenti Industria | €1.120 (€280/trim.)          | €3.780 (€545/trim. + €400/trim. per i dirigenti pensionati)                 | Assistenza sanitaria                  |
| GS-FASI                      | Dirigenti Industria | —                            | €100                                                                        | Assistenza sanitaria (quota solidale) |

Note sui singoli fondi:

- **Fondo Mario Negri**: fondo preesistente in squilibrio finanziario, con deducibilità integrale della quota dirigente (art. 20, c. 7, D.Lgs. 252/2005). Il rinnovo del CCNL Dirigenti Terziario del 5 novembre 2025 porta dal 2026 la quota dirigente al 2% e l'integrativo azienda al 2,52% (2,57% nel 2027, 2,62% nel 2028). La quota aziendale è inclusa nel costo aziendale ma, per semplificazione, non riduce il plafond della previdenza complementare.
- **FASDAC**: della quota azienda (8,07%) concorrono al limite di €3.615,20 solo il 5,29% per i dirigenti in servizio al netto del premio LTC di €206,60; il 2,78% per la gestione pensionati e il premio LTC non rilevano (Ris. AE 78/E/2004, accordo di rinnovo 2022). Con il solo FASDAC la quota del dirigente (€859,08) resta quindi interamente esente.
- **Fondo EST, Quas, Fondo Fast**: la quota del lavoratore è esclusa dall'imponibile IRPEF, trattandosi di contributi a casse sanitarie entro il limite; non riduce l'imponibile INPS.
- **mètaSalute, Sanimpresa, GS-FASI**: nessuna trattenuta al lavoratore, solo costo aziendale. I piani integrativi facoltativi di mètaSalute a carico del lavoratore si inseriscono come fondo personalizzato.
- **FASI**: quote del dirigente in servizio dalla circolare FASI 2026, invariate rispetto al 2025. L'azienda versa anche €1.600 l'anno per ogni dirigente in forza per l'assistenza ai dirigenti pensionati (art. G del Regolamento FASI, importo della circolare 2023): è un costo aziendale soggetto alla solidarietà del 10%, ma non è reddito del dirigente e non concorre al suo limite (Ris. AE 78/E/2004). **GS-FASI** (Gestione Separata FASI) copre i dirigenti involontariamente disoccupati: €100 l'anno per ogni dirigente in servizio, a carico azienda, fuori dal limite del dirigente.
- **Quadrifor, CFMT**: enti bilaterali per la formazione, senza beneficio fiscale e senza contributo di solidarietà.

Un fondo per dirigenti (Negri, Pastore, CFMT, FASDAC, FASI, GS-FASI, o un fondo personalizzato con l'opzione "Fondo per dirigenti") porta alle aliquote INPS datore dei dirigenti nel [costo aziendale](#13-costo-aziendale).

##### Fondi personalizzati

Per i CCNL non in tabella si possono aggiungere fondi con nome, contributo annuo lavoratore, contributo annuo azienda, trattamento fiscale (uno dei quattro sopra) e flag dirigenti. Un fondo con trattamento "previdenza complementare" entra nel plafond di €5.300 insieme al fondo pensione, in proporzione ai contributi; uno con trattamento "assistenza sanitaria" entra nel limite di €3.615,20.

##### Risparmio fiscale

Per le quote dedotte o esenti il calcolatore mostra il risparmio fiscale: la differenza di carico fiscale (IRPEF, addizionali, bonus) tra il calcolo senza e con le deduzioni, ripartita tra i fondi in proporzione alla quota dedotta da ciascuno. Il netto si riduce del contributo meno il risparmio.

---

#### 11. Previdenza Complementare (Fondo Pensione Integrativo)

La previdenza complementare consente al lavoratore dipendente di versare contributi a un fondo pensione integrativo, ottenendo un beneficio fiscale sotto forma di deduzione dall'imponibile IRPEF.

##### Struttura dei Contributi

| Fonte                 | Descrizione                                                                       |
| --------------------- | --------------------------------------------------------------------------------- |
| Contributo lavoratore | Percentuale della RAL trattenuta dalla busta paga                                 |
| Contributo datore     | Percentuale della RAL versata dall'azienda (costo aggiuntivo)                     |
| Contributo EBITEMP    | Percentuale della RAL versata dall'ente bilaterale (lavoratori somministrati)     |
| Contributo welfare    | Importo versato dal datore tramite il piano welfare (sezione Benefit non tassati) |

Le percentuali dipendono dal CCNL applicato e dalla scelta individuale del lavoratore. Valori tipici: 0,55% - 2% per il lavoratore, 1% - 2% per il datore.

Per i **lavoratori somministrati** iscritti a Fon.Te., l'ente bilaterale EBITEMP (Ente Bilaterale Nazionale per il Lavoro Temporaneo) versa un contributo aggiuntivo al fondo pensione. Il contributo EBITEMP non è una trattenuta dalla busta paga del lavoratore, ma concorre al limite annuo di deducibilità. Valore tipico: 2%.

##### Deducibilità Fiscale (Art. 10, c.1, lett. e-bis, TUIR - aggiornato da L. 199/2025)

| Parametro                    | Valore                                             |
| ---------------------------- | -------------------------------------------------- |
| Limite annuo di deducibilità | €5.300 (dal 2026)                                  |
| Cosa concorre al limite      | Contributo lavoratore + datore + EBITEMP + welfare |
| TFR destinato al fondo       | Escluso dal limite                                 |

**Formula:**

```
Contributo Lavoratore = RAL × Percentuale Lavoratore
Contributo Datore = RAL × Percentuale Datore
Contributo EBITEMP = RAL × Percentuale EBITEMP (se lavoratore somministrato)
Totale Contributi = Contributo Lavoratore + Contributo Datore + Contributo EBITEMP
Deduzione Effettiva = MIN(Totale Contributi, €5.300)
Eccedenza Non Deducibile = MAX(0, Totale Contributi − €5.300)
```

##### Effetto sul Calcolo

- **IRPEF:** La deduzione riduce l'imponibile IRPEF (e quindi anche le addizionali regionale e comunale)
- **Contributi INPS:** Calcolati sull'imponibile previdenziale **pieno** (nessuna riduzione)
- **Netto in busta:** Solo il contributo lavoratore è una trattenuta reale dal netto
- **Contributo datore:** Non è una trattenuta dalla busta paga, ma concorre al limite di deducibilità
- **Contributo EBITEMP:** Come il contributo datore, non è una trattenuta dal netto, ma concorre al limite di deducibilità
- **Contributo welfare:** Come il contributo datore, è pagato dall'azienda (incluso nel costo aziendale), non è una trattenuta dal netto e concorre al limite di deducibilità

##### Esempio

Con RAL €40.000, contributo lavoratore 1%, contributo datore 1,5%:

```
Contributo lavoratore: €40.000 × 1% = €400/anno
Contributo datore: €40.000 × 1,5% = €600/anno
Totale: €1.000 (sotto il limite di €5.300)
Deduzione effettiva: €1.000
Risparmio IRPEF nominale (aliquota marginale 33%): €330/anno
Costo netto per il lavoratore: circa €400 − €330 = €70/anno
```

Il calcolatore non si ferma all'aliquota marginale: il **risparmio fiscale** mostrato è la differenza di carico fiscale (IRPEF finale, addizionali regionale e comunale, indennità cuneo e trattamento integrativo) tra il calcolo senza e con le deduzioni. Nella fascia €28.000 − €50.000, ad esempio, ogni euro dedotto recupera anche parte della detrazione lavoro dipendente (1.910/22.000) e, tra €32.000 e €40.000, della detrazione cuneo (1.000/8.000), oltre alle addizionali: l'aliquota marginale effettiva supera il 50%. Quando concorrono più deduzioni (es. Fondo Negri e fondo pensione) il risparmio è ripartito in proporzione alla quota dedotta da ciascuna.

> **Nota:** L'eventuale eccedenza non deducibile non genera risparmio fiscale nell'anno di versamento, ma sarà esente da tassazione al momento dell'erogazione della prestazione pensionistica.

##### Interazione con fondi in squilibrio finanziario (Fondo Mario Negri)

Il Fondo Mario Negri è un fondo preesistente ammesso al regime transitorio di deroga (art. 20, c.7, D.Lgs. 252/2005), che riconosce la **completa deducibilità** dei contributi senza alcun limite annuo. Tuttavia, i contributi versati al Fondo Negri **riducono il plafond di €5.300** disponibile per la deducibilità di eventuali contributi a fondi pensione integrativi ordinari.

```
Plafond residuo = MAX(0, €5.300 − Contributo dirigente Fondo Negri)
Esempio: €5.300 − €1.184,49 = €4.115,51 disponibili per altri fondi
```

> **Nota:** nel calcolo, il plafond è ridotto dalla quota del contributo Fondo Negri a carico del dirigente, essendo l'unica componente modellata. La quota aziendale, non inclusa nel calcolo, in realtà concorre anch'essa alla riduzione del plafond.

##### Preset dei fondi pensione negoziali

La sezione previdenza complementare ha un preset per i fondi negoziali più diffusi, che imposta le percentuali del CCNL e usa la RAL come base di riferimento (da correggere se il contratto usa una base diversa):

| Fondo     | CCNL                     | Lavoratore                               | Azienda                                                          | Base                                                                      |
| --------- | ------------------------ | ---------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Cometa    | Metalmeccanici industria | ≥ 1,2%                                   | 2% (2,2% per chi si iscrive entro i 35 anni, dal 1° giugno 2022) | Minimi tabellari del livello                                              |
| Fon.Te.   | Terziario Confcommercio  | ≥ 0,55% (di cui 0,05% quota associativa) | 1,55%, se si conferisce il TFR                                   | Retribuzione utile al TFR (art. 107 CCNL)                                 |
| Previndai | Dirigenti industria      | ≥ 2% (dal 2025)                          | 6% (4%, con minimo €4.800 l'anno, più 2%)                        | Retribuzione globale lorda fino a €200.000 (massimale applicato alla RAL) |

Il contributo azienda spetta solo se il lavoratore versa la propria quota minima. Il TFR conferito al fondo non concorre al plafond. I fondi contrattuali personalizzati con trattamento "previdenza complementare" condividono lo stesso plafond: contributi di lavoratore e azienda si sommano a quelli del fondo pensione e la deduzione è ripartita in proporzione.

> **Riferimento normativo:** D.Lgs. 252/2005 (Disciplina delle forme pensionistiche complementari), Art. 10, c.1, lett. e-bis, TUIR (DPR 917/1986), L. 199/2025 (Legge di Bilancio 2026, art. 1, c. 201).

---

#### 12. Regimi per il rientro in Italia

In **Opzioni contrattuali**, scegli il regime che ti spetta per l'anno fiscale selezionato. Il calcolo applica il regime al reddito da lavoro dipendente inserito.

| Regime                               | Reddito esente | Tetto annuo del reddito agevolabile |
| ------------------------------------ | -------------- | ----------------------------------- |
| Impatriati 2024+                     | 50% o 60%      | €600.000                            |
| Impatriati, regime precedente        | 70%            | Nessuno                             |
| Impatriati, regime precedente al Sud | 90%            | Nessuno                             |
| Impatriati, proroga                  | 50%            | Nessuno                             |
| Impatriati, proroga                  | 90%            | Nessuno                             |
| Docenti e ricercatori                | 90%            | Nessuno                             |

- **Impatriati 2024+.** Il regime ordinario dura cinque periodi d'imposta. L'esenzione sale al 60% con almeno un figlio minorenne residente in Italia, alle condizioni di legge. [D.Lgs. 209/2023, art. 5](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=5&atto.codiceRedazionale=23G00222&atto.dataPubblicazioneGazzetta=2023-12-28)
- **Impatriati, regime precedente.** La disciplina transitoria consente di continuare a fruire dell'art. 16 del D.Lgs. 147/2015 per i trasferimenti di residenza anagrafica entro il 31 dicembre 2023. Le opzioni al 70% e al 90% al Sud si riferiscono ai primi cinque periodi d'imposta. La proroga, se spettante, dura altri cinque periodi con esenzione del 50%, che sale al 90% nei casi previsti per chi ha almeno tre figli minorenni o a carico. [Circolare AdE 33/E/2020](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7B832395BE-1984-446E-845F-6F052A6A0B93%7D) · [D.Lgs. 209/2023, art. 5, c. 9](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=5&atto.codiceRedazionale=23G00222&atto.dataPubblicazioneGazzetta=2023-12-28)
- **Docenti e ricercatori.** L'esenzione del 90% si applica ai redditi agevolabili di docenza o ricerca. Per chi rientra dal 2020, la durata ordinaria è di sei periodi d'imposta. Sale a otto con un figlio minorenne o a carico oppure con l'acquisto di un'abitazione alle condizioni previste, a undici con due figli e a tredici con almeno tre. [Camera dei deputati, dossier sulla fiscalità internazionale](https://documenti.camera.it/leg19/dossier/pdf/FI0043.pdf)

##### Effetto sul Calcolo

- L'importo esente riduce la base imponibile di IRPEF e addizionali. Le detrazioni per lavoro dipendente e carichi familiari usano il reddito complessivo ridotto. I contributi INPS si calcolano sull'intero imponibile previdenziale.
- Per il **cuneo fiscale**, la quota esente di ogni regime concorre alle soglie di reddito complessivo e alla fascia del reddito di lavoro dipendente. La percentuale dell'indennità si applica al reddito di lavoro imponibile. [L. 207/2024, art. 1, c. 9](https://www.normattiva.it/eli/id/2024/12/31/24G00229/CONSOLIDATED/20251219) · [Circolare AdE 4/E/2025, par. 1.2, esempio 3](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7BCEEFD3BC-3B00-42D7-AED1-5AFB7C40827E%7D)
- Per il **trattamento integrativo**, la quota esente di ogni regime concorre alle soglie di reddito complessivo. L'IRPEF lorda e le detrazioni usate nella verifica si calcolano sul reddito ridotto. [Agenzia delle Entrate, Quadro C, rigo C14](https://infoprecompilata.agenziaentrate.gov.it/portale/quadro-c-lavoro-dipendente)

##### Formula

```
Reddito Agevolabile = MAX(0, Reddito Lavoro Dipendente)
Se regime 2024+, Reddito Agevolabile = MIN(Reddito Agevolabile, €600.000)
Importo Esente = Reddito Agevolabile × Percentuale Esenzione
Reddito Tassabile = Reddito Lavoro Dipendente − Importo Esente
Reddito Complessivo = Reddito Tassabile + Altri Redditi
```

---

#### 13. Costo Aziendale

Il costo aziendale rappresenta la spesa complessiva che l'azienda sostiene per un dipendente, ed è sempre significativamente superiore alla RAL. Viene calcolato a partire dai dati già inseriti: contributo addizionale NASpI, contributo di solidarietà e recupero dello 0,50% sul TFR non richiedono input aggiuntivi. La sezione opzionale **Costo aziendale** del form aggiunge premio INAIL, motivo e rinnovi del tempo determinato, esoneri contributivi e aliquote agevolate dell'apprendistato. Nessuna di queste voci cambia lo stipendio netto.

##### Formula

```
COSTO AZIENDALE = RAL + Retribuzione Variabile + Contributi INPS Datore − Esonero Contributivo
                + Addizionale NASpI (tempo determinato)
                + Contributo di Solidarietà + Premio INAIL
                + TFR (al netto dello 0,50% IVS)
                + Fondi Contrattuali (datore)
                + Fondo Pensione (datore)
                + Fringe Benefit + Rimborsi Trasferta + Benefit Non Tassati (Welfare)
```

##### Contributi INPS a Carico del Datore di Lavoro

I contributi INPS a carico del datore sono calcolati sull'imponibile previdenziale (lo stesso utilizzato per la quota lavoratore) e includono IVS, NASpI, malattia, maternità, CUAF, CIG e Fondo Garanzia TFR.

Per gli iscritti dal 1996 il massimale contributivo (€122.295 nel 2026) limita la sola quota IVS, pari al 23,81%; le contribuzioni minori restano dovute sull'intero imponibile:

```
INPS Datore = MIN(Imponibile, Massimale) × 23,81% + Imponibile × (Aliquota − 23,81%)
```

| Tipologia                                    | Aliquota Datore |
| -------------------------------------------- | --------------- |
| Operai/impiegati (senza CIGS)                | 28,98%          |
| Operai/impiegati (con CIGS)                  | 29,68%          |
| Apprendisti                                  | 11,61%          |
| Apprendisti, aziende fino a 9 dip. (1° anno) | 3,11%           |
| Apprendisti, aziende fino a 9 dip. (2° anno) | 4,61%           |
| Dirigenti (senza CIGS)                       | 26,54%          |
| Dirigenti (con CIGS)                         | 27,24%          |

> Le aliquote si riferiscono al settore Commercio/Terziario 2026 (fonte: tabelle INPS/Kitech). La qualifica di dirigente viene rilevata automaticamente dall'attivazione di un fondo per dirigenti (Fondo Negri, Pastore, CFMT, FASDAC, FASI, GS-FASI o un fondo personalizzato con l'opzione dirigenti); le stesse aliquote sono usate anche per i dirigenti industriali.

L'aliquota degli apprendisti è forfettaria: 10% più NASpI 1,31% e formazione 0,30%, e comprende anche il premio INAIL. Nelle aziende fino a 9 dipendenti il 10% scende all'1,5% il primo anno e al 3% il secondo (art. 1, c. 773, L. 296/2006); dal terzo anno si torna all'11,61%.

##### Contributo Addizionale NASpI (Tempo Determinato)

I contratti a tempo determinato pagano un contributo addizionale dell'1,4% (art. 2, c. 28, L. 92/2012), aumentato di 0,5 punti per ogni rinnovo del contratto (art. 3, c. 2, D.L. 87/2018). Le proroghe non contano.

```
Addizionale NASpI = Imponibile × (1,4% + 0,5% × Rinnovi)
```

È una contribuzione minore: è dovuta sull'intero imponibile, senza massimale. Non si applica agli apprendisti.

Il motivo del contratto, nella sezione Costo aziendale, decide se il contributo e il suo aumento per rinnovo sono dovuti (art. 2, c. 29, L. 92/2012):

| Motivo del contratto                                                             | Contributo addizionale |
| -------------------------------------------------------------------------------- | ---------------------- |
| Ordinario                                                                        | Dovuto                 |
| Sostituzione di un lavoratore assente                                            | Escluso                |
| Attività stagionali del D.P.R. 1525/1963 o di CCNL stipulati entro il 31/12/2011 | Escluso                |
| Attività stagionali definite solo da contratti collettivi successivi             | Dovuto                 |

[Circolare INPS 121/2019](https://servizi2.inps.it/servizi/Bussola/VisualizzaDoc.aspx?Accessibile=yes&iIDLink=-1&sVirtualURL=%2FCircolari%2FCircolare+numero+121+del+06-09-2019.htm) · [Messaggio INPS 483/2025](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2025/02/Circolare_14821/Allegati/15893_Messaggio-numero-483-del-07-02-2025.pdf)

##### Premio INAIL

Il premio INAIL varia per settore e rischio professionale (da 0,3% a oltre 12%, cioè da 3‰ a oltre 120‰). Il tasso, in per mille, si indica nella sezione Costo aziendale e si applica alla stessa retribuzione imponibile dei contributi INPS, senza massimale:

```
Premio INAIL = Imponibile × Tasso INAIL (‰) / 1.000
```

Il calcolatore considera il premio interamente a carico del datore. Per gli apprendisti il premio è compreso nell'aliquota INPS forfettaria (art. 1, c. 773, L. 296/2006) e non viene aggiunto.

##### Contributo di Solidarietà 10%

I contributi del datore destinati a previdenza complementare e assistenza sanitaria integrativa sono esclusi dall'imponibile previdenziale, ma il datore versa all'INPS un contributo di solidarietà del 10% (art. 16 D.Lgs. 252/2005, art. 9-bis D.L. 103/1991):

```
Contributo di Solidarietà = 10% × (Fondo Pensione datore + Fondo Pensione welfare
                                 + Fondi contrattuali datore (previdenza e sanità)
                                 + Assistenza sanitaria welfare)
```

Non si applica ai contributi del lavoratore, al TFR conferito al fondo pensione né ai fondi non deducibili (Fondo Pastore, CFMT, Quadrifor). I contributi datore alle casse sanitarie sono esclusi dall'imponibile previdenziale senza limite (art. 12, c. 4, lett. f, L. 153/1969): il 10% grava sull'intero importo, anche sulla parte oltre i €3.615,20 che è imponibile solo ai fini IRPEF.

##### TFR (Trattamento di Fine Rapporto)

```
TFR Annuo = (RAL + Indennità Trasfertista + Quota Variabile Utile al TFR) / 13,5 − 0,50% × MIN(Imponibile, Massimale)
```

Il TFR è un accantonamento obbligatorio a carico del datore (Art. 2120 c.c.), indipendentemente da dove viene destinato (azienda, INPS o fondo pensione). La quota annua si riduce del contributo aggiuntivo IVS dello 0,50% (art. 3, c. 15-16, L. 297/1982): il datore lo versa all'INPS insieme agli altri contributi, già compreso nel 23,81% IVS, e lo recupera sul TFR. Contare il TFR pieno conterebbe due volte lo 0,50%.

La riduzione non si applica agli apprendisti. Con un esonero contributivo lo 0,50% non versato non si recupera (Messaggio INPS 1817/2019): il calcolatore riduce il recupero in proporzione alla quota di contributi esonerata.

##### Esoneri Contributivi

Alcune assunzioni danno diritto a un esonero dai contributi INPS a carico del datore, per un massimo di 24 mesi. L'esonero non riduce il premio INAIL, il contributo addizionale NASpI e il contributo di solidarietà.

| Esonero                              | Destinatari                                                                  | Quota  | Tetto mensile              |
| ------------------------------------ | ---------------------------------------------------------------------------- | ------ | -------------------------- |
| Bonus Giovani (art. 22 D.L. 60/2024) | Under 35 mai assunti a tempo indeterminato                                   | 100%   | €500                       |
| Bonus Giovani, ZES unica             | Come sopra, per sedi nella ZES unica del Mezzogiorno                         | 100%   | €650                       |
| Bonus Donne (art. 23 D.L. 60/2024)   | Donne svantaggiate                                                           | 100%   | €650                       |
| Bonus ZES (art. 24 D.L. 60/2024)     | Over 35 disoccupati da 24 mesi, aziende fino a 10 dipendenti nella ZES unica | 100%   | €650                       |
| Personalizzato                       | Altri esoneri, proroghe o quote ridotte                                      | Libera | Libero (anche senza tetto) |

```
Esonero = MIN(INPS Datore × Quota × Mesi / 12, Tetto Mensile × Mesi)
```

Il calcolo è annuo: quota e tetto mensile si applicano ai mesi di esonero indicati. L'esonero si applica ai contributi INPS datore nel loro insieme, senza separare le contribuzioni minori che alcuni esoneri escludono. Requisiti e finestre di assunzione cambiano con le proroghe: vanno verificati con le circolari INPS.

##### Fondi Contrattuali (Quota Datore 2026)

Per ogni fondo selezionato il datore sostiene la quota aziendale della [tabella fondi](#tabella-2026), più il contributo di solidarietà del 10% su previdenza e sanità:

| Fondo                 | Base di Calcolo    | Aliquota/Importo | Costo Annuo Datore | Solidarietà 10% |
| --------------------- | ------------------ | ---------------- | ------------------ | --------------- |
| Fondo Mario Negri     | €59.224,54 (conv.) | 15,38%           | ~€9.109            | Sì              |
| Fondo Antonio Pastore | Importo fisso      | —                | €4.856,45          | No              |
| CFMT                  | Importo fisso      | —                | €276               | No              |
| FASDAC                | €45.940 (conv.)    | 8,07%            | ~€3.707            | Sì              |
| Fondo EST             | €13/mese           | —                | €156               | Sì              |
| Sanimpresa (Lazio)    | €14/mese           | —                | €168               | Sì              |
| Fondo Fast            | €10/mese           | —                | €120               | Sì              |
| Quas                  | Importo fisso      | —                | €390               | Sì              |
| Quadrifor             | Importo fisso      | —                | €50                | No              |
| mètaSalute            | €13/mese           | —                | €156               | Sì              |
| FASI                  | €945/trimestre     | —                | €3.780             | Sì              |
| GS-FASI               | Importo fisso      | —                | €100               | Sì              |

Dettaglio aliquote:

- **Fondo Mario Negri**: contributo ordinario azienda 12,86% + integrativo 2,52% = 15,38% della retribuzione convenzionale
- **FASDAC**: 5,29% per dirigenti in servizio (compreso il premio LTC di €206,60) + 2,78% per gestione pensionati = 8,07% della retribuzione convenzionale
- **FASI**: €545 a trimestre per il dirigente in servizio + €400 a trimestre per l'assistenza ai dirigenti pensionati (art. G del Regolamento FASI)

La quota azienda dei fondi sanitari oltre il limite di €3.615,20 (insieme al welfare e alle quote lavoratore) diventa reddito imponibile IRPEF del lavoratore, ma non cambia il costo aziendale.

##### Fondo Pensione Integrativo (Quota Datore)

Se attiva la previdenza complementare con contributo a carico del datore, tale importo è incluso nel costo aziendale, insieme al contributo di solidarietà del 10%.

##### Fringe Benefit, Rimborsi Trasferta e Benefit Non Tassati

Il costo aziendale include anche le componenti variabili erogate dall'azienda, se presenti:

- **Fringe Benefit:** il valore totale dei fringe benefit erogati (buoni acquisto, buoni carburante, rimborsi utenze/affitto/mutuo, auto aziendale, altri). Per l'auto aziendale, viene utilizzato il valore convenzionale ai fini fiscali.
- **Rimborsi Trasferta:** il totale dei rimborsi spese per trasferte (forfettari ed analitici, sia esenti che tassati).
- **Benefit Non Tassati (Welfare):** il totale dei benefit di welfare aziendale erogati (buoni pasto, assistenza sanitaria, abbonamento trasporti, servizi welfare). La previdenza complementare da welfare è inclusa nella voce Fondo Pensione (datore/welfare).
- **Rimborso Affitto Neoassunti 2025:** l'intero rimborso (quota esente ed eccedenza), su cui il datore paga anche i contributi, perché la franchigia di €5.000 vale solo ai fini IRPEF.

> Queste voci contribuiscono anche all'imponibile previdenziale per le eventuali parti tassabili, e il relativo costo INPS datore è già incluso nella voce "Contributi INPS Datore".

##### Esempio

Per un impiegato con RAL €35.000, senza CIGS:

```
RAL:                         €35.000,00
INPS Datore (28,98%):        €10.143,00
TFR (35.000/13,5):           € 2.592,59
Recupero 0,50% IVS sul TFR:  −€  175,00
──────────────────────────────────────────
Costo Aziendale:             €47.560,59
```

Per un dirigente con RAL €80.000, con tutti i fondi CCNL Terziario:

```
RAL:                         €80.000,00
INPS Datore (26,54%):        €21.232,00
TFR (80.000/13,5):           € 5.925,93
Recupero 0,50% IVS sul TFR:  −€  400,00
Fondo Negri (datore):        € 9.108,73
Fondo Pastore (datore):      € 4.856,45
CFMT (datore):               €   276,00
FASDAC (datore):             € 3.707,36
Solidarietà 10%:             € 1.281,61   (su Negri e FASDAC)
──────────────────────────────────────────
Costo Aziendale:             €125.988,08
```

Per un impiegato a tempo determinato con RAL €30.000, al primo rinnovo, con tasso INAIL 4‰:

```
RAL:                         €30.000,00
INPS Datore (28,98%):        € 8.694,00
Addizionale NASpI (1,9%):    €   570,00
Premio INAIL (4‰):           €   120,00
TFR (30.000/13,5):           € 2.222,22
Recupero 0,50% IVS sul TFR:  −€  150,00
──────────────────────────────────────────
Costo Aziendale:             €41.456,22
```

Lo stesso impiegato assunto a tempo indeterminato con il Bonus Giovani per tutto l'anno:

```
RAL:                         €30.000,00
INPS Datore (28,98%):        € 8.694,00
Esonero Bonus Giovani:       −€ 6.000,00   (€500 × 12 mesi)
Premio INAIL (4‰):           €   120,00
TFR (30.000/13,5):           € 2.222,22
Recupero 0,50% IVS sul TFR:  −€   46,48   (solo sul 31% di contributi non esonerati)
──────────────────────────────────────────
Costo Aziendale:             €34.989,74
```

#### 14. Borse di Studio (Dottorato/Post-laurea)

Dal 7 giugno 2025, le borse di studio post-laurea assegnate da università italiane sono soggette a tassazione come **redditi assimilati al lavoro dipendente** (Art. 50, comma 1, lett. c, TUIR), per effetto del D.L. 45/2025 convertito in L. 79/2025.

##### INPS Gestione Separata

Le borse sono soggette a INPS Gestione Separata con le seguenti aliquote (2026):

| Voce                     | Aliquota      | A carico di     |
| ------------------------ | ------------- | --------------- |
| Gestione Separata totale | 35,03%        | -               |
| Quota borsista           | 1/3 (~11,68%) | Borsista        |
| Quota ente               | 2/3 (~23,35%) | Università/Ente |

##### Cumulo IRPEF

L'imponibile IRPEF della borsa (importo lordo − contributo GS borsista) si **cumula** con il reddito da lavoro dipendente per il calcolo di:

- Scaglioni IRPEF
- Detrazioni lavoro dipendente (ricalcolate sul reddito complessivo)
- Addizionali regionali e comunali
- Cuneo fiscale e trattamento integrativo

##### Non influisce su

- INPS ordinario (lavoro dipendente)
- Costo aziendale
- TFR

##### Formula

```
Imponibile Borsa = Importo Lordo − (Importo Lordo × 35,03% / 3)
Reddito Complessivo = Reddito Lavoro Dipendente + Imponibile Borsa + Altri Redditi
Netto Borsa = Importo Lordo − Contributo GS Borsista − Quota IRPEF/Addizionali sulla Borsa
```

#### 15. Borsa di Studio come Tipo di Contratto (Dottorato di Ricerca)

Le borse di dottorato di ricerca, specializzazione medica e corsi di perfezionamento all'estero sono **totalmente esenti da IRPEF** (Art. 4, L. 476/1984; Art. 6, co. 6, L. 398/1989). Questa esenzione **non** è stata toccata dal D.L. 45/2025 che ha colpito solo le borse post-laurea generiche.

Quando si seleziona "Borsa di studio" come tipo di contratto, il calcolo è drasticamente semplificato rispetto al lavoro dipendente.

##### Cosa si applica

| Voce                                      | Si applica? |
| ----------------------------------------- | ----------- |
| INPS Gestione Separata                    | Sì          |
| IRPEF e scaglioni                         | No (esente) |
| Addizionali regionali/comunali            | No (esente) |
| Detrazioni lavoro dipendente              | No          |
| Cuneo fiscale / Trattamento integrativo   | No          |
| TFR                                       | No          |
| Tredicesima / Quattordicesima             | No          |
| CCNL, fondi dirigenti, Fondo EST          | No          |
| Regime per il rientro in Italia           | No          |
| Previdenza complementare (fondo pensione) | No          |

##### INPS Gestione Separata

| Copertura pensionistica          | Aliquota totale | Borsista (1/3) | Ente (2/3) |
| -------------------------------- | --------------- | -------------- | ---------- |
| Senza altra copertura            | 35,03%          | ~11,68%        | ~23,35%    |
| Con altra copertura obbligatoria | 24,00%          | ~8,00%         | ~16,00%    |

L'aliquota ridotta al 24% si applica quando il borsista ha un'altra posizione previdenziale obbligatoria (es. iscrizione a una cassa professionale).

##### Formula

```
Netto Annuo = Importo Lordo − (Importo Lordo × Aliquota GS / 3)
Netto Mensile = Netto Annuo / 12
Costo Ente = Importo Lordo + (Importo Lordo × Aliquota GS × 2/3)
```

##### Esempio: Borsa di dottorato €16.243 (senza altra copertura)

```
Importo Lordo:         € 16.243,00
GS Totale (35,03%):    €  5.690,33
GS Borsista (1/3):     € -1.896,78
────────────────────────────────────
Netto Annuo:           € 14.346,22
Netto Mensile:         €  1.195,52

Costo per l'Ente:      € 20.036,55
```

---

#### 16. Mensilità Ordinaria, Tredicesima e Quattordicesima

Il netto annuo non si distribuisce in parti uguali tra le mensilità. In busta paga:

- le **detrazioni** (lavoro dipendente, carichi familiari, cuneo fiscale, altre detrazioni) sono riconosciute per dodicesimi sulle sole mensilità ordinarie;
- i **bonus** (indennità cuneo fiscale e trattamento integrativo) sono erogati mese per mese sulle mensilità ordinarie;
- le **addizionali** regionale e comunale sono trattenute a rate sulle mensilità ordinarie (dell'anno successivo, per il saldo);
- **tredicesima e quattordicesima** subiscono contributi e IRPEF, ma senza detrazioni, addizionali né bonus. L'IRPEF è calcolata applicando gli scaglioni mensili (scaglioni annui / 12) all'imponibile della sola mensilità aggiuntiva.

Il calcolatore mostra il **Netto mensile** della mensilità ordinaria e il netto di ogni mensilità aggiuntiva. Inserisci gli straordinari, i bonus non agevolati e le una tantum come **Retribuzione variabile** lorda annua, oltre alla RAL. L'importo entra negli imponibili INPS e IRPEF e nel costo aziendale. Per il TFR, indica la quota utile prevista dalle regole del tuo CCNL. La quota è inizialmente pari a zero. [Art. 2120 c.c.](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.codiceRedazionale=082U0297&atto.dataPubblicazioneGazzetta=1982-05-31)

Le mensilità ordinarie e aggiuntive sono stimate ricalcolando il netto con gli stessi dati e la retribuzione variabile a zero. Nel riepilogo, l’**effetto netto stimato della retribuzione variabile** è la differenza tra i due netti annui. La stima tiene conto anche dei cambiamenti di scaglioni e di eventuali soglie per detrazioni e bonus.

##### Mensilità aggiuntiva

```
Lordo             = RAL / Mensilità
Contributi INPS   = Lordo × (Contributi INPS annui / Imponibile previdenziale annuo)
Fondo pensione    = Contributo lavoratore annuo / Mensilità   (solo se ripartito per mensilità)
Imponibile IRPEF  = (Lordo − Contributi − Quota dedotta fondo) × (1 − Quota esente del regime di rientro)
IRPEF lorda       = IRPEF(Imponibile × 12) / 12                (scaglioni mensili)
IRPEF trattenuta  = MIN(IRPEF lorda, IRPEF Finale annua / Mensilità aggiuntive)
Netto             = Lordo − Contributi − Fondo pensione − IRPEF trattenuta
```

Il minimo sull'IRPEF riproduce il conguaglio di fine anno: quando le detrazioni azzerano l'imposta dovuta nell'anno, la ritenuta della tredicesima viene restituita e anche la tredicesima risulta senza IRPEF.

##### Mensilità ordinaria

Ogni voce annua nello scenario con retribuzione variabile a zero è ripartita per differenza.

```
Voce ordinaria = (Voce annua − Mensilità aggiuntive × Voce aggiuntiva) / 12
```

Addizionali, bonus, fringe benefit e rimborsi tassati, welfare oltre soglia, premio di risultato e relativa imposta sostitutiva, borsa di studio, trattenuta auto e Gestione Separata del borsista gravano per intero sulle dodici mensilità ordinarie. I contributi ai fondi contrattuali sono mensili su dodici mesi; il contributo al fondo pensione segue l'opzione "ripartisci per mensilità".

##### Esempio: RAL €30.000, 13 mensilità, Lombardia, Milano

```
                        Ordinaria    Tredicesima
Lordo                   € 2.307,69   € 2.307,69
Contributi INPS 9,19%   € -212,08    € -212,08
Imponibile IRPEF        € 2.095,62   € 2.095,62
IRPEF lorda (23%)       €  481,99    €  481,99
Detrazioni              € -253,69    €      —
IRPEF trattenuta        € -228,30    € -481,99
Addizionali             €  -49,66    €      —
─────────────────────────────────────────────────
Netto                   € 1.817,66   € 1.613,62

Controllo: 12 × 1.817,66 + 1.613,62 = 23.425,52 = Netto Annuo
Media semplice (23.425,52 / 13) = 1.801,96
```

Il conguaglio di fine anno e le rate delle addizionali spostano gli importi tra i mesi, non il totale: il cedolino di dicembre e quelli dell'anno successivo possono discostarsi dalla mensilità ordinaria qui stimata.

---

#### 17. TFR Netto (Tassazione Separata e Rivalutazione)

Il TFR compare nel [costo aziendale](#tfr-trattamento-di-fine-rapporto) come accantonamento lordo, ma chi valuta un'offerta vuole sapere quanto ne incasserà. La sezione **TFR** dei risultati stima il netto alla cessazione, a RAL costante: senza input aggiuntivi per un anno di servizio con TFR in azienda; la sezione opzionale **TFR** del form aggiunge gli anni di servizio previsti, la destinazione (azienda o fondo pensione) e l'inflazione attesa. Il TFR **non entra nel netto annuo in busta** né nel percepito: matura come accantonamento del datore ed è tassato a parte alla liquidazione.

##### Accantonamento e Rivalutazione (TFR in Azienda)

```
Quota Annua = RAL / 13,5 − 0,50% × MIN(Imponibile, Massimale)
Tasso di Rivalutazione = 1,5% + 75% × Inflazione FOI (dicembre su dicembre)
Rivalutazione Anno N = Fondo al 31/12 dell'anno N−1 × Tasso
Imposta Sostitutiva = 17% × Rivalutazione (trattenuta dal fondo)
TFR Lordo alla Cessazione = Σ Quote + Σ Rivalutazioni − Σ Imposta Sostitutiva
```

La rivalutazione (art. 2120, c. 4, c.c.) si applica al fondo accantonato al 31 dicembre dell'anno precedente, quindi il primo anno non si rivaluta; se l'indice FOI scende, resta solo l'1,5% fisso. Nel 2025 l'inflazione FOI dicembre su dicembre è stata 1,08% e il coefficiente 2,311148% (fonte ISTAT, 16 gennaio 2026). L'imposta sostitutiva (art. 11, c. 3, D.Lgs. 47/2000) è al 17% dal 2015 (art. 1, c. 623, L. 190/2014). Lo stesso trattamento vale per il TFR versato al Fondo di Tesoreria INPS (aziende con almeno 50 dipendenti). L'inflazione attesa predefinita è il 2%.

##### Tassazione Separata (art. 17, c. 1, lett. a, e art. 19 TUIR)

```
Imponibile = Σ Quote accantonate (TFR al netto delle rivalutazioni già tassate)
Reddito di Riferimento = Imponibile × 12 / Anni di servizio
Aliquota Media = IRPEF per scaglioni (Reddito di Riferimento) / Reddito di Riferimento
Imposta = Imponibile × Aliquota Media − Detrazione D.M. 20/03/2008
TFR Netto = TFR Lordo alla Cessazione − Imposta
```

Il TFR è imponibile al netto delle rivalutazioni già assoggettate a imposta sostitutiva (art. 19, c. 1, TUIR). L'aliquota si determina sul **reddito di riferimento**, cioè l'imponibile diviso per gli anni e frazioni di anno di servizio e moltiplicato per dodici, con gli scaglioni IRPEF in vigore nell'anno in cui matura il diritto alla percezione: è l'aliquota media, senza detrazioni, che il reddito avrebbe scontato se percepito anno per anno. A RAL costante il reddito di riferimento è la quota annua × 12 e non cambia con gli anni di servizio. Il calcolatore considera anni interi.

Il datore applica questa imposta come ritenuta; l'Agenzia delle Entrate **riliquida** poi l'imposta con l'aliquota media IRPEF dei cinque anni precedenti la cessazione, iscrivendo a ruolo la differenza o rimborsando l'eccedenza (art. 19, c. 1, TUIR). Se in nessuno dei cinque anni c'è stato reddito imponibile si applica l'aliquota del primo scaglione (c. 1-bis). Il calcolatore si ferma alla ritenuta del datore e segnala la riliquidazione in una nota.

| Reddito di Riferimento | Detrazione D.M. 20 marzo 2008        |
| ---------------------- | ------------------------------------ |
| ≤ €7.500               | €70                                  |
| €7.500 − €28.000       | €50 + €20 × (€28.000 − RR) / €20.500 |
| €28.000 − €30.000      | €50 × (€30.000 − RR) / €2.000        |
| > €30.000              | €0                                   |

La detrazione (art. 2, c. 514, L. 244/2007 e D.M. 20 marzo 2008) spetta per i rapporti cessati dal 1° aprile 2008, senza scadenza, una sola volta per cessazione, e si sottrae all'imposta fino ad azzerarla. La detrazione di €61,97 per anno dell'art. 19, c. 1-ter, TUIR riguarda solo i rapporti a tempo determinato di durata effettiva non superiore a due anni e non è calcolata. Per il TFR maturato fino al 31 dicembre 2000 valgono le regole previgenti (riduzione di €309,87 per anno), fuori dall'ambito del calcolatore.

##### TFR al Fondo Pensione (art. 11, c. 6, D.Lgs. 252/2005)

```
Aliquota = MAX(9%, 15% − 0,30% × MAX(0, Anni di partecipazione − 15))
TFR Netto = Σ Quote × (1 − Aliquota)
```

Il TFR conferito al fondo pensione non si rivaluta con il meccanismo dell'art. 2120 c.c. e la prestazione finale è tassata con una ritenuta a titolo d'imposta del 15%, ridotta di 0,30 punti per ogni anno di partecipazione oltre il quindicesimo, fino al 9% (riduzione massima di 6 punti, raggiunta al 35° anno). Il calcolatore assume che l'anzianità di iscrizione coincida con gli anni di servizio e non stima i rendimenti del fondo, tassati a parte con imposta sostitutiva del 20% (12,5% sulla quota in titoli di Stato) ed esclusi dalla base imponibile della prestazione. Non si applica la detrazione del D.M. 20 marzo 2008. Per chi era iscritto prima del 2007 i montanti maturati fino al 2006 seguono le regole previgenti, non calcolate.

##### Esempio: RAL €30.000, un anno di servizio, TFR in azienda

```
Quota annua (30.000 / 13,5 − 150):     € 2.072,22
Reddito di riferimento (× 12):          € 24.866,67
Aliquota media (23% su 24.866,67):           23,00%
Imposta lorda:                          €   476,61
Detrazione D.M. 20/03/2008:             −€   53,06
────────────────────────────────────────────────────
Imposta:                                €   423,55
TFR netto stimato:                      € 1.648,67
```

##### Esempio: RAL €30.000, 3 anni di servizio, inflazione 2%

```
Tasso di rivalutazione (1,5% + 75% × 2%):      3,00%
Quote accantonate (3 × 2.072,22):          € 6.216,67
Rivalutazione (anno 2 e anno 3):           € 188,05
Imposta sostitutiva 17%:                   −€  31,97
TFR lordo alla cessazione:                 € 6.372,74
Imposta (23% × 6.216,67 − 53,06):          −€ 1.376,78
──────────────────────────────────────────────────────
TFR netto stimato:                         € 4.995,96   (€ 1.665,32 per anno)
```

---

#### 18. Premi di Risultato

I premi di risultato di ammontare variabile, legati a incrementi di produttività, redditività, qualità, efficienza o innovazione e previsti da contratti aziendali o territoriali depositati, godono di un'imposta sostitutiva dell'IRPEF e delle addizionali (art. 1, c. 182-190, L. 208/2015). Lo stesso regime vale per le somme erogate come partecipazione agli utili.

##### Parametri 2026

| Parametro                                       | Valore                                 | Fonte                                        |
| ----------------------------------------------- | -------------------------------------- | -------------------------------------------- |
| Aliquota imposta sostitutiva                    | **1%** (premi erogati nel 2026 e 2027) | L. 199/2025, art. 1, c. 9                    |
| Limite annuo dell'imponibile agevolabile        | **€5.000** (conversioni comprese)      | L. 199/2025, art. 1, c. 9; Ris. AE 22/E/2026 |
| Reddito di lavoro dipendente anno precedente    | ≤ €80.000                              | L. 208/2015, art. 1, c. 186                  |
| Quota decontribuita (coinvolgimento paritetico) | primi €800 del premio in denaro        | D.L. 50/2017, art. 55                        |

> **Storico:** aliquota 10% ed €3.000 a regime; 5% nel 2023 (L. 197/2022), 2024 (L. 213/2023) e 2025 (L. 207/2024, c. 385, che l'aveva estesa anche al 2026-2027). La L. 199/2025 sostituisce per il 2026 e il 2027 l'1% e i €5.000; salvo proroghe, dal 2028 tornano il 10% e i €3.000. Il limite di €4.000 con coinvolgimento paritetico (c. 189) vale solo per i contratti stipulati prima del 24 aprile 2017: per quelli successivi il coinvolgimento dà diritto alla decontribuzione.

##### Trattamento del premio in denaro

| Fase                   | Regola                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Contributi INPS        | Il premio è imponibile previdenziale per lavoratore e datore (aliquote ordinarie, massimale compreso)         |
| Imponibile agevolabile | Premio al netto dei contributi lavoratore, entro il limite residuo di €5.000 (Circ. AE 28/E/2016, par. 1.2)   |
| Imposta sostitutiva    | 1% dell'imponibile agevolabile, al posto di IRPEF e addizionali; la quota non concorre al reddito complessivo |
| Eccedenza              | Quota oltre il limite: reddito di lavoro dipendente a IRPEF ordinaria, con addizionali                        |
| Reddito > €80.000      | Nessuna agevolazione: il premio è tassato per intero come retribuzione ordinaria                              |

La quota a imposta sostitutiva non entra nel reddito complessivo: non riduce le detrazioni, non alza le addizionali e non incide su cuneo fiscale e trattamento integrativo. Il risparmio mostrato nel dettaglio è la differenza di carico fiscale (IRPEF, addizionali e bonus) tra la tassazione ordinaria della stessa quota e il calcolo effettivo, al netto dell'imposta sostitutiva pagata.

##### Conversione in welfare (c. 184 e 184-bis)

Il lavoratore può scegliere di ricevere il premio, in tutto o in parte, sotto forma di benefit:

| Destinazione                              | Trattamento                                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Benefit welfare (art. 51, c. 2 e 3, TUIR) | Esente da imposte e contributi entro il limite di €5.000; conteggiato nel totale percepito            |
| Previdenza complementare (c. 184-bis)     | Esente da imposte e contributi entro il limite; **non concorre** al plafond di deducibilità di €5.300 |
| Conversioni oltre il limite               | Reddito in natura tassato ordinariamente (IRPEF e INPS), non percepito in denaro                      |

Le conversioni usano per prime il limite di €5.000 (Ris. AE 22/E/2026): il premio in denaro accede all'imposta sostitutiva solo per la parte residua. Sulla quota versata alla previdenza complementare il datore paga il contributo di solidarietà del 10% (art. 16 D.Lgs. 252/2005).

##### Coinvolgimento paritetico (D.L. 50/2017, art. 55)

Se il contratto prevede il coinvolgimento paritetico dei lavoratori nell'organizzazione del lavoro, sui primi €800 del premio in denaro:

- il lavoratore non versa contributi INPS, quindi l'intera quota entra nell'imponibile agevolabile;
- il datore riduce di 20 punti percentuali la propria aliquota (per gli apprendisti, entro l'aliquota agevolata).

La decontribuzione spetta solo ai premi che accedono al regime (reddito dell'anno precedente entro €80.000).

##### Formula

```
Premio in Denaro = Importo − Quota Welfare − Quota Previdenza
Conversioni Esenti = MIN(Quota Welfare + Quota Previdenza, €5.000)
Limite Residuo = €5.000 − Conversioni Esenti
Quota Decontribuita = MIN(Premio in Denaro, €800)            [solo con coinvolgimento paritetico]
Contributi Premio = Contributi(Imponibile) − Contributi(Imponibile − Premio in Denaro)
Imponibile Sostitutiva = MIN(Premio in Denaro − Contributi Premio, Limite Residuo)
Imposta Sostitutiva = Imponibile Sostitutiva × 1%
Quota a IRPEF Ordinaria = Premio in Denaro − Contributi Premio − Imponibile Sostitutiva
Decontribuzione Datore = Quota Decontribuita × 20%
```

##### Esempio

Premio €3.000 in denaro, RAL €25.000, aliquota INPS 9,19%:

```
Contributi INPS sul premio: €3.000 × 9,19% = €275,70
Imponibile a imposta sostitutiva: €3.000 − €275,70 = €2.724,30 (entro €5.000)
Imposta sostitutiva: €2.724,30 × 1% = €27,24
Netto del premio: €3.000 − €275,70 − €27,24 = €2.697,06
```

Con tassazione ordinaria gli stessi €2.724,30 avrebbero pagato IRPEF al 23%, addizionali e la perdita di detrazione lavoro dipendente: il risparmio stimato dal calcolatore è di circa €1.030 l'anno.

##### Cosa non è modellato

- Il premio non è conteggiato nella quota TFR (RAL / 13,5), come previsto dalla maggior parte dei CCNL per le voci variabili.
- La rinuncia scritta all'imposta sostitutiva (c. 182) e le azioni assegnate in sostituzione del premio (c. 184-bis, lett. c).

> **Riferimento normativo:** L. 208/2015, art. 1, c. 182-190; L. 199/2025, art. 1, c. 9; D.L. 50/2017, art. 55; D.M. 25 marzo 2016; Circ. AE 28/E/2016; Circ. AE 5/E/2018; Ris. AE 22/E/2026.

---

#### 19. Componenti con imposta sostitutiva

Le soglie di accesso si confrontano con il reddito di lavoro dipendente dell'anno precedente, sommando i diversi rapporti di lavoro. Il cedolino indica il lordo di ogni voce, l'imponibile agevolato e l'eventuale quota a tassazione ordinaria. I premi di risultato hanno una sezione e un limite propri. Con un regime per il rientro in Italia, incrementi CCNL e maggiorazioni godono della stessa esenzione e l'imposta sostitutiva si applica alla sola quota imponibile. [Circolare AdE 2/E/2026](https://www.agenziaentrate.gov.it/portale/documents/d/guest/circolare-n-2-del-24-febbraio-2026)

- **Incrementi da rinnovi CCNL.** Per il 2026, aliquota del 5% sul lordo al netto dei contributi del lavoratore, con reddito 2025 fino a €33.000. Indica la quota per i rinnovi nazionali del privato sottoscritti dal 2024 al 2026, già compresa nella RAL. [L. 199/2025, art. 1, c. 7](https://www.normattiva.it/eli/stato/LEGGE/2025/12/30/199/CONSOLIDATED) · [Circolare AdE 3/E/2026](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7B2080FF9E-0000-CE18-BAED-912F2697ABB1%7D)
- **Notturno, festivo e turni.** Per il 2026, aliquota del 15% fino a €1.500 di imponibile, con reddito 2025 fino a €40.000. Indica gli importi lordi oltre la RAL nel privato, escluse le attività turistiche, termali e di somministrazione di alimenti e bevande. [L. 199/2025, art. 1, c. 10-11](https://www.normattiva.it/eli/stato/LEGGE/2025/12/30/199/CONSOLIDATED)
- **Mance.** Dal 2025, aliquota del 5% fino al 30% del reddito dell'anno nel settore ricettivo e della ristorazione, mance incluse, con reddito dell'anno precedente fino a €75.000. La quota agevolata è esente da INPS e INAIL e conta per le detrazioni e i benefici con requisiti reddituali. L'eccedenza segue le regole ordinarie. Le mance provengono dai clienti e concorrono al netto del lavoratore. [Circolare AdE 4/E/2025](https://def.finanze.it/DocTribFrontend/getContent.do?id=%7B7CC565F8-09C0-4BC6-B725-9E556F578021%7D) · [Circolare INPS 156/2025](https://www.inps.it/it/it/inps-comunica/atti/circolari-messaggi-e-normativa/dettaglio.circolari-e-messaggi.2025.12.circolare-numero-156-del-30-12-2025_15125.html)
- **Rinuncia.** Il lavoratore può rinunciare per iscritto all'imposta sostitutiva sugli incrementi CCNL e su notturno, festivo e turni, separatamente, oltre che sulle mance. La voce rinunciata torna a IRPEF e addizionali ordinarie e conta per detrazioni, cuneo e trattamento integrativo. Contributi, costo aziendale e le altre voci non cambiano. Le scelte restano nei link condivisi. [L. 199/2025, art. 1, c. 7 e 10-11](https://www.normattiva.it/eli/stato/LEGGE/2025/12/30/199/CONSOLIDATED)
- **Trattamento integrativo speciale turismo.** Per il 2026, spetta su richiesta e vale il 15% della retribuzione lorda per lavoro notturno e straordinario festivo dal 1° gennaio al 30 settembre, con reddito 2025 fino a €40.000. Indica la retribuzione del periodo già conteggiata nella RAL o nella retribuzione variabile. Il trattamento si aggiunge al netto come bonus esente. [L. 199/2025, art. 1, c. 18-21](https://www.normattiva.it/eli/stato/LEGGE/2025/12/30/199/CONSOLIDATED)

---

### Sequenza di Calcolo

```
┌─────────────────────────────────────────────────────────────────┐
│  1. INPUT                                                       │
│     RAL + Variabile + Fringe, Rimborsi, Welfare e Premio        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. CALCOLO FRINGE BENEFIT                                      │
│     → Verifica soglia esenzione                                 │
│     → Determina parte imponibile e parte esente                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  3. CALCOLO RIMBORSI TRASFERTA                                  │
│     → Forfettario vs Analitico                                  │
│     → Verifica tracciabilità pagamenti                          │
│     → Determina parte esente e parte tassata                    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  4. CALCOLO BENEFIT WELFARE                                     │
│     → Verifica limiti per categoria                             │
│     → Determina eccedenze tassabili                             │
│     → Rimborso affitto neoassunti: esente IRPEF entro €5.000    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  4b. PREMIO DI RISULTATO (se presente)                          │
│      → Quota in denaro, welfare e previdenza (esenti ≤ €5.000)  │
│      → Conversioni oltre il limite: reddito in natura tassato   │
│      → Coinvolgimento paritetico: €800 senza contributi         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  5. IMPONIBILE PREVIDENZIALE                                    │
│     = RAL + Variabile + Fringe, Rimborsi ed Eccedenze tassati   │
│       + Rimborso Affitto Neoassunti (per intero)                │
│       + Premio in denaro (− €800 decontribuiti, lavoratore)     │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  6. CONTRIBUTI INPS                                             │
│     = Imponibile × Aliquota + Eventuale 1% Aggiuntivo           │
│                                                                 │
│  6a. IMPOSTA SOSTITUTIVA PREMIO                                 │
│      = MIN(Premio − Contributi sul premio, Limite residuo) × 1% │
│      La quota agevolata esce dal reddito complessivo            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  6b. FONDI CONTRATTUALI (CCNL selezionati e personalizzati)     │
│      Contributi annui fissi lavoratore e azienda, per fondo:    │
│      → Sanitari: esenti entro €3.615,20 con il welfare sanità   │
│      → Previdenziali: nel plafond €5.300 con il fondo pensione  │
│      → Negri: dedotto per intero, riduce il plafond             │
│      → Non deducibili: trattenuta diretta dal netto             │
│      La quota lavoratore è sempre una trattenuta reale          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  6e. PREVIDENZA COMPLEMENTARE (se attiva)                       │
│      Contributo lav. + datore + EBITEMP + welfare, ded. ≤ €5.300│
│      → Riduce l'imponibile IRPEF (con cap)                     │
│      → Solo contributo lavoratore è trattenuta dal netto        │
│      → Datore, EBITEMP e welfare non sono trattenute            │
│      → NON riduce l'imponibile previdenziale (INPS)            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  6f. REGIME PER IL RIENTRO IN ITALIA (se attivo)                 │
│      → Reddito agevolabile fino a €600.000 nel regime 2024+     │
│      → Importo esente = Agevolabile × Percentuale del regime    │
│      → Riduce l'imponibile IRPEF e delle addizionali            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  7. IMPONIBILE IRPEF                                            │
│     = Imponibile Previdenziale − Contributi INPS                │
│       − Contributi obbligatori per qualifica                    │
│       − Deduzione previdenza complementare (max €5.300)         │
│       − Quota premio a imposta sostitutiva                      │
│       − Importo esente per il rientro in Italia (se attivo)     │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  8. IRPEF LORDA                                                 │
│     → Calcolo per scaglioni progressivi                         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  9. DETRAZIONI                                                  │
│     → Lavoro dipendente (+ maggiorazione)                       │
│     → Carichi familiari (coniuge, figli, ascendenti)            │
│     → Cuneo fiscale (se reddito 20k-40k)                        │
│     → Altre detrazioni                                          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  10. IRPEF NETTA                                                │
│      = MAX(0, IRPEF Lorda − Detrazioni Lavoro − Detrazioni      │
│        Familiari − Altre Detrazioni)                            │
│                                                                 │
│  10b. IRPEF FINALE                                              │
│       = MAX(0, IRPEF Netta − Detrazione Cuneo Fiscale)          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  11. ADDIZIONALI                                                │
│      → Regionale (per scaglioni)                                │
│      → Comunale (aliquota unica, con eventuale esenzione)       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  12. BONUS                                                      │
│      → Indennità cuneo fiscale (se reddito ≤ 20k)               │
│      → Trattamento integrativo (se spettante)                   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  13. RISULTATO FINALE                                           │
│      Netto = Imponibile − Contributi INPS − IRPEF Finale        │
│     − Imposta Sostitutiva Premio − Addizionali                  │
│     − Contributi obb. qualifica − Prev. compl. + Bonus          │
│                                                                 │
│      Totale Percepito = Netto + Esenti (premio welfare incluso) │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  13b. MENSILITÀ                                                 │
│      Stima sullo scenario con il solo fisso                     │
│      Tredicesima/quattordicesima: lordo, contributi, IRPEF      │
│      sugli scaglioni mensili senza detrazioni, né addizionali   │
│      né bonus. Ordinaria = (annuo − aggiuntive) / 12            │
│      Netto Mensile = netto della mensilità ordinaria            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  14. COSTO AZIENDALE                                            │
│      = RAL + Variabile + INPS Datore − Esonero + NASpI          │
│        + Solidarietà 10% + INAIL + TFR (− 0,50% IVS)            │
│        + Fondi Contrattuali (datore) + Fondo Pensione (datore)  │
│        + Fringe Benefit + Rimborsi Trasferta + Benefit Non Tass.│
│        + Premio di Risultato − Decontribuzione €800 × 20%       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  15. TFR NETTO (stima alla cessazione, fuori dal netto)         │
│      → Quote × anni, rivalutazione 1,5% + 75% FOI, −17%         │
│      → Azienda: aliquota media IRPEF sul reddito di riferimento │
│        (quote × 12 / anni) − detrazione D.M. 20/03/2008         │
│      → Fondo pensione: 15% − 0,30% per anno oltre il 15°, ≥ 9%  │
└─────────────────────────────────────────────────────────────────┘
```

### Anno fiscale 2027 (provvisorio)

Le sezioni precedenti descrivono il 2026. Il 2027 usa le stesse regole con le differenze in tabella. La legge di bilancio 2027 non è ancora in vigore (A.S. 2132, testo approvato dalla Camera il 22 dicembre 2026). La fonte delle nuove regole nazionali è il [dossier della Camera del 21 dicembre 2026](https://documenti.camera.it/leg19/dossier/Pdf/ID0016fvol1.pdf).

| Voce                         | 2026                                | 2027                                                   |
| ---------------------------- | ----------------------------------- | ------------------------------------------------------ |
| Secondo scaglione IRPEF, 33% | fino a €50.000                      | fino a €55.000, solo per il 2027                       |
| Contributo aggiuntivo 1%     | oltre €56.224                       | oltre €58.023 (stima)                                  |
| Massimale contributivo       | €122.295                            | €126.209 (stima)                                       |
| Donazioni ai partiti         | 26%                                 | 19%                                                    |
| Madri con tre figli          | esonero IVS fino a €250/mese        | nessun esonero, bonus senza limiti di reddito          |
| Bonus mamme                  | €60/mese                            | €100/mese, limite di €40.000 solo con due figli        |
| Soglia fringe benefit        | €2.000 con figli a carico           | €2.000 con figli a carico o sotto i 31 anni            |
| Rinnovi CCNL agevolati       | 2024-2026                           | 2024-2027                                              |
| Primo impiego stabile        | -                                   | esente il 30% del reddito, entro €40.000               |
| Bonus Donne                  | €650/mese                           | €650/mese, €800 per le residenti nella ZES unica       |
| Fondo Mario Negri, datore    | 15,38%                              | 15,43%                                                 |
| Fondo Fast, datore           | €120                                | €138                                                   |
| Emilia-Romagna               | 2,78% tra €28.000 e €50.000         | 2,63%                                                  |
| Lazio                        | 1,73% fino a €28.000                | 1,73% fino a €35.000                                   |
| Bolzano                      | detrazioni di €430,50 e €340/figlio | detrazioni di €700 e €500/figlio                       |
| Abruzzo e Liguria            | scaglioni a €28.000 e €50.000       | stesse aliquote, scaglioni a €28.000 e €55.000 (stima) |
| Comuni con tre scaglioni     | €28.000 e €50.000                   | stesse aliquote, €28.000 e €55.000                     |

**Primo impiego stabile** (art. 360-octies D.Lgs. 117/2026). Spetta nel settore privato a chi è assunto per la prima volta a tempo indeterminato nel 2026 o nel 2027, prima dei 30 anni. Non si cumula con i regimi per il rientro.

```
QUOTA ESENTE = MIN(Reddito lavoro dipendente, 40.000) × 30%
```

- La quota esente esce dall'imponibile di IRPEF e addizionali. I contributi INPS restano uguali.
- La quota esente conta nei limiti di reddito di detrazioni, cuneo fiscale e trattamento integrativo.
- Sotto circa €12.900 di RAL l'esenzione riduce il netto. L'IRPEF lorda più bassa non supera la detrazione per lavoro dipendente e il trattamento integrativo non spetta.

**TFR.** Con più di un anno di servizio la cessazione cade dopo il 2027, quindi la stima usa lo scaglione ordinario di €50.000.

---

### Riferimenti Normativi

| Normativa                   | Contenuto                                |
| --------------------------- | ---------------------------------------- |
| **TUIR (DPR 917/1986)**     | Testo Unico Imposte sui Redditi          |
| **D.Lgs. 117/2026**         | Nuovo TUIR, dal 1° gennaio 2027          |
| **Art. 51 TUIR**            | Determinazione reddito lavoro dipendente |
| **Art. 13 TUIR**            | Detrazioni lavoro dipendente             |
| **Art. 12 TUIR**            | Detrazioni carichi familiari             |
| **L. 207/2024**             | Legge di Bilancio 2025                   |
| **L. 199/2025**             | Legge di Bilancio 2026                   |
| **D.Lgs. 192/2024**         | Riforma IRPEF-IRES                       |
| **L. 438/1992**             | Contributo aggiuntivo 1%                 |
| **Circ. AE 5/E/2024**       | Chiarimenti fringe benefit               |
| **Circ. AE 4/E/2025**       | Chiarimenti LB 2025, affitto neoassunti  |
| **Circ. AE 10/E/2025**      | Auto aziendali uso promiscuo             |
| **Circ. AE 15/E/2025**      | Rimborsi trasferta e tracciabilità       |
| **D.Lgs. 252/2005**         | Previdenza complementare                 |
| **Art. 10 TUIR**            | Deduzioni dal reddito complessivo        |
| **Art. 5 D.Lgs. 209/2023**  | Regime impatriati 2024+                  |
| **Art. 16 D.Lgs. 147/2015** | Regime impatriati precedente e proroghe  |
| **Art. 44 D.L. 78/2010**    | Regime per docenti e ricercatori         |
| **Art. 2120 c.c.**          | Trattamento di Fine Rapporto (TFR)       |
| **L. 297/1982**             | Contributo 0,50% IVS recuperato sul TFR  |
| **Art. 17 e 19 TUIR**       | Tassazione separata del TFR              |
| **D.Lgs. 47/2000**          | Imposta sostitutiva sulla rivalutazione  |
| **L. 190/2014**             | Imposta sostitutiva TFR al 17%           |
| **D.M. 20 marzo 2008**      | Detrazione sul TFR (L. 244/2007, c. 514) |
| **Art. 11 D.Lgs. 252/2005** | Tassazione prestazioni fondo pensione    |
| **L. 92/2012**              | Contributo addizionale NASpI             |
| **D.L. 87/2018**            | Aumento addizionale NASpI per rinnovo    |
| **D.L. 103/1991**           | Contributo di solidarietà 10%            |
| **L. 153/1969, art. 12**    | Imponibile previdenziale, esclusioni     |
| **Ris. AE 78/E/2004**       | Contributi FASI per pensionati e limite  |
| **L. 296/2006**             | Contribuzione apprendisti                |
| **D.L. 60/2024**            | Esoneri Bonus Giovani, Donne e ZES       |
| **D.L. 62/2026**            | Esoneri per le assunzioni 2026-2027      |
| **L. 208/2015, art. 1**     | Premi di risultato, c. 182-190           |
| **D.L. 50/2017, art. 55**   | Decontribuzione premi, coinv. paritetico |
| **Circ. AE 28/E/2016**      | Premi di risultato e welfare sostitutivo |
| **Ris. AE 22/E/2026**       | Limite €5.000 anche alle conversioni     |

---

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
