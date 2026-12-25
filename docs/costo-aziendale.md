[← Indice](../README.md#indice)

# Costo Aziendale

Il costo aziendale rappresenta la spesa complessiva che l'azienda sostiene per un dipendente, ed è sempre significativamente superiore alla RAL. Viene calcolato a partire dai dati già inseriti: contributo addizionale NASpI, contributo di solidarietà e recupero dello 0,50% sul TFR non richiedono input aggiuntivi. La sezione opzionale **Costo aziendale** del form aggiunge premio INAIL, motivo e rinnovi del tempo determinato, esoneri contributivi e aliquote agevolate dell'apprendistato. Nessuna di queste voci cambia lo stipendio netto.

## Formula

```
COSTO AZIENDALE = RAL + Retribuzione Variabile + Contributi INPS Datore − Esonero Contributivo
                + Addizionale NASpI (tempo determinato)
                + Contributo di Solidarietà + Premio INAIL
                + TFR (al netto dello 0,50% IVS)
                + Fondi Contrattuali (datore)
                + Fondo Pensione (datore)
                + Fringe Benefit + Rimborsi Trasferta + Benefit Non Tassati (Welfare)
```

## Contributi INPS a Carico del Datore di Lavoro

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

## Contributo Addizionale NASpI (Tempo Determinato)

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

## Premio INAIL

Il premio INAIL varia per settore e rischio professionale (da 0,3% a oltre 12%, cioè da 3‰ a oltre 120‰). Il tasso, in per mille, si indica nella sezione Costo aziendale e si applica alla stessa retribuzione imponibile dei contributi INPS, senza massimale:

```
Premio INAIL = Imponibile × Tasso INAIL (‰) / 1.000
```

Il calcolatore considera il premio interamente a carico del datore. Per gli apprendisti il premio è compreso nell'aliquota INPS forfettaria (art. 1, c. 773, L. 296/2006) e non viene aggiunto.

## Contributo di Solidarietà 10%

I contributi del datore destinati a previdenza complementare e assistenza sanitaria integrativa sono esclusi dall'imponibile previdenziale, ma il datore versa all'INPS un contributo di solidarietà del 10% (art. 16 D.Lgs. 252/2005, art. 9-bis D.L. 103/1991):

```
Contributo di Solidarietà = 10% × (Fondo Pensione datore + Fondo Pensione welfare
                                 + Fondi contrattuali datore (previdenza e sanità)
                                 + Assistenza sanitaria welfare)
```

Non si applica ai contributi del lavoratore, al TFR conferito al fondo pensione né ai fondi non deducibili (Fondo Pastore, CFMT, Quadrifor). I contributi datore alle casse sanitarie sono esclusi dall'imponibile previdenziale senza limite (art. 12, c. 4, lett. f, L. 153/1969): il 10% grava sull'intero importo, anche sulla parte oltre i €3.615,20 che è imponibile solo ai fini IRPEF.

## TFR (Trattamento di Fine Rapporto)

```
TFR Annuo = (RAL + Indennità Trasfertista + Quota Variabile Utile al TFR) / 13,5 − 0,50% × MIN(Imponibile, Massimale)
```

Il TFR è un accantonamento obbligatorio a carico del datore (Art. 2120 c.c.), indipendentemente da dove viene destinato (azienda, INPS o fondo pensione). La quota annua si riduce del contributo aggiuntivo IVS dello 0,50% (art. 3, c. 15-16, L. 297/1982): il datore lo versa all'INPS insieme agli altri contributi, già compreso nel 23,81% IVS, e lo recupera sul TFR. Contare il TFR pieno conterebbe due volte lo 0,50%.

La riduzione non si applica agli apprendisti. Con un esonero contributivo lo 0,50% non versato non si recupera (Messaggio INPS 1817/2019): il calcolatore riduce il recupero in proporzione alla quota di contributi esonerata.

## Esoneri Contributivi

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

## Fondi Contrattuali (Quota Datore 2026)

Per ogni fondo selezionato il datore sostiene la quota aziendale della [tabella fondi](fondi-contrattuali.md#tabella-2026), più il contributo di solidarietà del 10% su previdenza e sanità:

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

## Fondo Pensione Integrativo (Quota Datore)

Se attiva la previdenza complementare con contributo a carico del datore, tale importo è incluso nel costo aziendale, insieme al contributo di solidarietà del 10%.

## Fringe Benefit, Rimborsi Trasferta e Benefit Non Tassati

Il costo aziendale include anche le componenti variabili erogate dall'azienda, se presenti:

- **Fringe Benefit:** il valore totale dei fringe benefit erogati (buoni acquisto, buoni carburante, rimborsi utenze/affitto/mutuo, auto aziendale, altri). Per l'auto aziendale, viene utilizzato il valore convenzionale ai fini fiscali.
- **Rimborsi Trasferta:** il totale dei rimborsi spese per trasferte (forfettari ed analitici, sia esenti che tassati).
- **Benefit Non Tassati (Welfare):** il totale dei benefit di welfare aziendale erogati (buoni pasto, assistenza sanitaria, abbonamento trasporti, servizi welfare). La previdenza complementare da welfare è inclusa nella voce Fondo Pensione (datore/welfare).
- **Rimborso Affitto Neoassunti 2025:** l'intero rimborso (quota esente ed eccedenza), su cui il datore paga anche i contributi, perché la franchigia di €5.000 vale solo ai fini IRPEF.

> Queste voci contribuiscono anche all'imponibile previdenziale per le eventuali parti tassabili, e il relativo costo INPS datore è già incluso nella voce "Contributi INPS Datore".

## Esempio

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
