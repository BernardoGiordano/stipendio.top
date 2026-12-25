[← Indice](../README.md#indice)

# Sequenza di Calcolo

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
