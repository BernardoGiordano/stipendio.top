[← Indice](../README.md#indice)

# IRPEF

L'Imposta sul Reddito delle Persone Fisiche è calcolata per scaglioni progressivi.

## Scaglioni 2026

| Scaglione | Reddito           | Aliquota |
| --------- | ----------------- | -------- |
| 1°        | Fino a €28.000    | 23%      |
| 2°        | €28.001 − €50.000 | **33%**  |
| 3°        | Oltre €50.000     | 43%      |

## Formule di Calcolo Rapido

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
