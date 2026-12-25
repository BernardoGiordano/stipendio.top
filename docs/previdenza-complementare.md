[← Indice](../README.md#indice)

# Previdenza Complementare (Fondo Pensione Integrativo)

La previdenza complementare consente al lavoratore dipendente di versare contributi a un fondo pensione integrativo, ottenendo un beneficio fiscale sotto forma di deduzione dall'imponibile IRPEF.

## Struttura dei Contributi

| Fonte                 | Descrizione                                                                       |
| --------------------- | --------------------------------------------------------------------------------- |
| Contributo lavoratore | Percentuale della RAL trattenuta dalla busta paga                                 |
| Contributo datore     | Percentuale della RAL versata dall'azienda (costo aggiuntivo)                     |
| Contributo EBITEMP    | Percentuale della RAL versata dall'ente bilaterale (lavoratori somministrati)     |
| Contributo welfare    | Importo versato dal datore tramite il piano welfare (sezione Benefit non tassati) |

Le percentuali dipendono dal CCNL applicato e dalla scelta individuale del lavoratore. Valori tipici: 0,55% - 2% per il lavoratore, 1% - 2% per il datore.

Per i **lavoratori somministrati** iscritti a Fon.Te., l'ente bilaterale EBITEMP (Ente Bilaterale Nazionale per il Lavoro Temporaneo) versa un contributo aggiuntivo al fondo pensione. Il contributo EBITEMP non è una trattenuta dalla busta paga del lavoratore, ma concorre al limite annuo di deducibilità. Valore tipico: 2%.

## Deducibilità Fiscale (Art. 10, c.1, lett. e-bis, TUIR - aggiornato da L. 199/2025)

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

## Effetto sul Calcolo

- **IRPEF:** La deduzione riduce l'imponibile IRPEF (e quindi anche le addizionali regionale e comunale)
- **Contributi INPS:** Calcolati sull'imponibile previdenziale **pieno** (nessuna riduzione)
- **Netto in busta:** Solo il contributo lavoratore è una trattenuta reale dal netto
- **Contributo datore:** Non è una trattenuta dalla busta paga, ma concorre al limite di deducibilità
- **Contributo EBITEMP:** Come il contributo datore, non è una trattenuta dal netto, ma concorre al limite di deducibilità
- **Contributo welfare:** Come il contributo datore, è pagato dall'azienda (incluso nel costo aziendale), non è una trattenuta dal netto e concorre al limite di deducibilità

## Esempio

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

## Interazione con fondi in squilibrio finanziario (Fondo Mario Negri)

Il Fondo Mario Negri è un fondo preesistente ammesso al regime transitorio di deroga (art. 20, c.7, D.Lgs. 252/2005), che riconosce la **completa deducibilità** dei contributi senza alcun limite annuo. Tuttavia, i contributi versati al Fondo Negri **riducono il plafond di €5.300** disponibile per la deducibilità di eventuali contributi a fondi pensione integrativi ordinari.

```
Plafond residuo = MAX(0, €5.300 − Contributo dirigente Fondo Negri)
Esempio: €5.300 − €1.184,49 = €4.115,51 disponibili per altri fondi
```

> **Nota:** nel calcolo, il plafond è ridotto dalla quota del contributo Fondo Negri a carico del dirigente, essendo l'unica componente modellata. La quota aziendale, non inclusa nel calcolo, in realtà concorre anch'essa alla riduzione del plafond.

## Preset dei fondi pensione negoziali

La sezione previdenza complementare ha un preset per i fondi negoziali più diffusi, che imposta le percentuali del CCNL e usa la RAL come base di riferimento (da correggere se il contratto usa una base diversa):

| Fondo     | CCNL                     | Lavoratore                               | Azienda                                                          | Base                                                                      |
| --------- | ------------------------ | ---------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Cometa    | Metalmeccanici industria | ≥ 1,2%                                   | 2% (2,2% per chi si iscrive entro i 35 anni, dal 1° giugno 2022) | Minimi tabellari del livello                                              |
| Fon.Te.   | Terziario Confcommercio  | ≥ 0,55% (di cui 0,05% quota associativa) | 1,55%, se si conferisce il TFR                                   | Retribuzione utile al TFR (art. 107 CCNL)                                 |
| Previndai | Dirigenti industria      | ≥ 2% (dal 2025)                          | 6% (4%, con minimo €4.800 l'anno, più 2%)                        | Retribuzione globale lorda fino a €200.000 (massimale applicato alla RAL) |

Il contributo azienda spetta solo se il lavoratore versa la propria quota minima. Il TFR conferito al fondo non concorre al plafond. I fondi contrattuali personalizzati con trattamento "previdenza complementare" condividono lo stesso plafond: contributi di lavoratore e azienda si sommano a quelli del fondo pensione e la deduzione è ripartita in proporzione.

> **Riferimento normativo:** D.Lgs. 252/2005 (Disciplina delle forme pensionistiche complementari), Art. 10, c.1, lett. e-bis, TUIR (DPR 917/1986), L. 199/2025 (Legge di Bilancio 2026, art. 1, c. 201).
