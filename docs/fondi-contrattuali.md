[← Indice](../README.md#indice)

# Fondi Contrattuali (CCNL)

I CCNL prevedono fondi di previdenza, assistenza sanitaria e formazione finanziati con contributi fissi a carico del lavoratore e dell'azienda. Il calcolatore li raccoglie in una tabella per CCNL, con il trattamento fiscale di ciascuno, e permette di aggiungere **fondi personalizzati** per i contratti non coperti. I fondi pensione negoziali con contributi in percentuale (Cometa, Fon.Te., Previndai) sono invece preset della [previdenza complementare](previdenza-complementare.md).

## Trattamento fiscale

| Trattamento              | Quota lavoratore                                                                            | Quota azienda                                                                     | Solidarietà 10% |
| ------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------- |
| Assistenza sanitaria     | Esclusa dall'imponibile IRPEF entro €3.615,20 complessivi (art. 51, c. 2, lett. a)          | Esente entro lo stesso limite; l'eccedenza è reddito imponibile IRPEF, non INPS   | Sì              |
| Previdenza complementare | Dedotta entro il plafond di €5.300 condiviso con il fondo pensione (art. 10, e-bis)         | Reddito del lavoratore, dedotto entro lo stesso plafond; l'eccedenza è imponibile | Sì              |
| Deducibile senza limite  | Dedotta per intero (fondo in squilibrio, art. 20, c. 7, D.Lgs. 252/2005), riduce il plafond | Non è reddito; non riduce il plafond (semplificazione, vedi Fondo Negri)          | Sì              |
| Non deducibile           | Trattenuta diretta dal netto, senza beneficio fiscale                                       | Solo un costo aziendale                                                           | No              |

In tutti i casi la quota lavoratore **non riduce l'imponibile previdenziale** (INPS) e la quota azienda è esclusa dall'imponibile previdenziale ma concorre al [costo aziendale](costo-aziendale.md).

## Limite di esenzione dei contributi sanitari

Contributi versati dal datore e dal lavoratore a casse e fondi sanitari non concorrono al reddito "per un importo non superiore complessivamente a euro 3.615,20" (art. 51, c. 2, lett. a, TUIR). Il limite è unico: lo condividono tutti i fondi sanitari selezionati (quota azienda e quota lavoratore) e l'assistenza sanitaria della sezione welfare.

```
Contributi sanitari = Σ quota azienda fondi sanitari (al netto delle quote solidali)
                    + Assistenza sanitaria welfare
                    + Σ quota lavoratore fondi sanitari
Esente              = MIN(Contributi sanitari, €3.615,20)
Eccedenza           = Contributi sanitari − Esente   → reddito imponibile IRPEF
```

Il limite è attribuito nell'ordine: quote azienda dei fondi, welfare, quote lavoratore. L'ordine non cambia l'imponibile (ogni euro oltre il limite è tassato una volta sola), ma decide quale voce compare come eccedente nel dettaglio. I contributi che l'azienda versa per prestazioni ad altri (gestione dirigenti pensionati, premio LTC, dirigenti disoccupati) non concorrono al limite del lavoratore in servizio (Ris. AE 78/E/2004, accordo CCNL Dirigenti Terziario 2022), ma restano un costo soggetto al contributo di solidarietà.

## Tabella 2026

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

Un fondo per dirigenti (Negri, Pastore, CFMT, FASDAC, FASI, GS-FASI, o un fondo personalizzato con l'opzione "Fondo per dirigenti") porta alle aliquote INPS datore dei dirigenti nel [costo aziendale](costo-aziendale.md).

## Fondi personalizzati

Per i CCNL non in tabella si possono aggiungere fondi con nome, contributo annuo lavoratore, contributo annuo azienda, trattamento fiscale (uno dei quattro sopra) e flag dirigenti. Un fondo con trattamento "previdenza complementare" entra nel plafond di €5.300 insieme al fondo pensione, in proporzione ai contributi; uno con trattamento "assistenza sanitaria" entra nel limite di €3.615,20.

## Risparmio fiscale

Per le quote dedotte o esenti il calcolatore mostra il risparmio fiscale: la differenza di carico fiscale (IRPEF, addizionali, bonus) tra il calcolo senza e con le deduzioni, ripartita tra i fondi in proporzione alla quota dedotta da ciascuno. Il netto si riduce del contributo meno il risparmio.
