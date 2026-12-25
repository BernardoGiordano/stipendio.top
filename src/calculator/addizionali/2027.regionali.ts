import { ADDIZIONALI_REGIONALI as REGIONALI_2026 } from './2026.regionali';
import type { AddizionaleRegionale } from './addizionali';

/** Le regioni assenti da questo elenco mantengono le regole del 2026 */
export const ADDIZIONALI_REGIONALI_2027: Readonly<Record<string, AddizionaleRegionale>> = {
  ...REGIONALI_2026,

  // Stima: aliquote 2026 sugli scaglioni IRPEF 2027. Senza una legge regionale entro il 15 febbraio
  // 2027 le aliquote decadono e si applica l'1,23% (legge di bilancio 2027, art. 1, c. 795)
  AB: {
    scaglioni: [
      { limite: 28_000, aliquota: 0.0167 },
      { limite: 55_000, aliquota: 0.0287 },
      { limite: Infinity, aliquota: 0.0333 },
    ],
  },
  LI: {
    scaglioni: [
      { limite: 28_000, aliquota: 0.0123 },
      { limite: 55_000, aliquota: 0.0318 },
      { limite: Infinity, aliquota: 0.0323 },
    ],
  },

  ER: {
    scaglioni: [
      { limite: 15_000, aliquota: 0.0133 },
      { limite: 28_000, aliquota: 0.0193 },
      { limite: 50_000, aliquota: 0.0263 },
      { limite: Infinity, aliquota: 0.0333 },
    ],
  },

  // Legge di stabilità regionale approvata il 23 dicembre 2026. L'aliquota ridotta copre i redditi
  // della detrazione di 60 euro (28.001-30.000), che si assume cessata
  LA: {
    scaglioni: REGIONALI_2026['LA'].scaglioni,
    aliquotaRidotta: { limiteReddito: 35_000, aliquota: 0.0173 },
  },

  BZ: {
    ...REGIONALI_2026['BZ'],
    detrazioneBase: { limiteReddito: 90_000, importo: 700 },
    detrazioniFigli: [{ limiteReddito: 90_000, importo: 500 }],
  },
};
