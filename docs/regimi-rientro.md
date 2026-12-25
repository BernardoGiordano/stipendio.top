[← Indice](../README.md#indice)

# Regimi per il rientro in Italia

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

## Effetto sul Calcolo

- L'importo esente riduce la base imponibile di IRPEF e addizionali. Le detrazioni per lavoro dipendente e carichi familiari usano il reddito complessivo ridotto. I contributi INPS si calcolano sull'intero imponibile previdenziale.
- Per il **cuneo fiscale**, la quota esente di ogni regime concorre alle soglie di reddito complessivo e alla fascia del reddito di lavoro dipendente. La percentuale dell'indennità si applica al reddito di lavoro imponibile. [L. 207/2024, art. 1, c. 9](https://www.normattiva.it/eli/id/2024/12/31/24G00229/CONSOLIDATED/20251219) · [Circolare AdE 4/E/2025, par. 1.2, esempio 3](https://def.finanze.it/DocTribFrontend/getPrassiDetail.do?id=%7BCEEFD3BC-3B00-42D7-AED1-5AFB7C40827E%7D)
- Per il **trattamento integrativo**, la quota esente di ogni regime concorre alle soglie di reddito complessivo. L'IRPEF lorda e le detrazioni usate nella verifica si calcolano sul reddito ridotto. [Agenzia delle Entrate, Quadro C, rigo C14](https://infoprecompilata.agenziaentrate.gov.it/portale/quadro-c-lavoro-dipendente)

## Formula

```
Reddito Agevolabile = MAX(0, Reddito Lavoro Dipendente)
Se regime 2024+, Reddito Agevolabile = MIN(Reddito Agevolabile, €600.000)
Importo Esente = Reddito Agevolabile × Percentuale Esenzione
Reddito Tassabile = Reddito Lavoro Dipendente − Importo Esente
Reddito Complessivo = Reddito Tassabile + Altri Redditi
```
