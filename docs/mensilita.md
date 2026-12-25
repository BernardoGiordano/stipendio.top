[← Indice](../README.md#indice)

# Mensilità Ordinaria, Tredicesima e Quattordicesima

Il netto annuo non si distribuisce in parti uguali tra le mensilità. In busta paga:

- le **detrazioni** (lavoro dipendente, carichi familiari, cuneo fiscale, altre detrazioni) sono riconosciute per dodicesimi sulle sole mensilità ordinarie;
- i **bonus** (indennità cuneo fiscale e trattamento integrativo) sono erogati mese per mese sulle mensilità ordinarie;
- le **addizionali** regionale e comunale sono trattenute a rate sulle mensilità ordinarie (dell'anno successivo, per il saldo);
- **tredicesima e quattordicesima** subiscono contributi e IRPEF, ma senza detrazioni, addizionali né bonus. L'IRPEF è calcolata applicando gli scaglioni mensili (scaglioni annui / 12) all'imponibile della sola mensilità aggiuntiva.

Il calcolatore mostra il **Netto mensile** della mensilità ordinaria e il netto di ogni mensilità aggiuntiva. Inserisci gli straordinari, i bonus non agevolati e le una tantum come **Retribuzione variabile** lorda annua, oltre alla RAL. L'importo entra negli imponibili INPS e IRPEF e nel costo aziendale. Per il TFR, indica la quota utile prevista dalle regole del tuo CCNL. La quota è inizialmente pari a zero. [Art. 2120 c.c.](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.codiceRedazionale=082U0297&atto.dataPubblicazioneGazzetta=1982-05-31)

Le mensilità ordinarie e aggiuntive sono stimate ricalcolando il netto con gli stessi dati e la retribuzione variabile a zero. Nel riepilogo, l’**effetto netto stimato della retribuzione variabile** è la differenza tra i due netti annui. La stima tiene conto anche dei cambiamenti di scaglioni e di eventuali soglie per detrazioni e bonus.

## Mensilità aggiuntiva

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

## Mensilità ordinaria

Ogni voce annua nello scenario con retribuzione variabile a zero è ripartita per differenza.

```
Voce ordinaria = (Voce annua − Mensilità aggiuntive × Voce aggiuntiva) / 12
```

Addizionali, bonus, fringe benefit e rimborsi tassati, welfare oltre soglia, premio di risultato e relativa imposta sostitutiva, borsa di studio, trattenuta auto e Gestione Separata del borsista gravano per intero sulle dodici mensilità ordinarie. I contributi ai fondi contrattuali sono mensili su dodici mesi; il contributo al fondo pensione segue l'opzione "ripartisci per mensilità".

## Esempio: RAL €30.000, 13 mensilità, Lombardia, Milano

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
