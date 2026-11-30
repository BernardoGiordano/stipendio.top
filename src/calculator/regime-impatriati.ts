import type { DettaglioRegimeImpatriati, RegimeImpatriati } from './types';

interface ParametriRegime {
  label: string;
  percentualeEsenzione: number;
  percentualeEsenzioneMinorenni?: number;
  tettoRedditoAgevolabile?: number;
}

export const REGIMI_IMPATRIATI: Readonly<Record<RegimeImpatriati, ParametriRegime>> = {
  nessuno: { label: 'Nessuno', percentualeEsenzione: 0 },
  // D.Lgs. 209/2023, art. 5
  nuovo: {
    label: 'Impatriati 2024+',
    percentualeEsenzione: 0.5,
    percentualeEsenzioneMinorenni: 0.6,
    tettoRedditoAgevolabile: 600_000,
  },
  // D.Lgs. 147/2015, art. 16
  precedente70: { label: 'Impatriati, regime precedente', percentualeEsenzione: 0.7 },
  precedente90Sud: {
    label: 'Impatriati, regime precedente al Sud',
    percentualeEsenzione: 0.9,
  },
  proroga50: { label: 'Impatriati, proroga', percentualeEsenzione: 0.5 },
  proroga90: { label: 'Impatriati, proroga', percentualeEsenzione: 0.9 },
  // D.L. 78/2010, art. 44
  docentiRicercatori: { label: 'Docenti e ricercatori', percentualeEsenzione: 0.9 },
};

export function normalizzaRegimeImpatriati(regime: unknown): RegimeImpatriati {
  // I link, i salvataggi e gli input precedenti usavano un flag per il regime 2024+.
  if (regime === true) return 'nuovo';
  if (typeof regime === 'string' && Object.hasOwn(REGIMI_IMPATRIATI, regime)) {
    return regime as RegimeImpatriati;
  }
  return 'nessuno';
}

export function calcolaRegimeImpatriati(
  regime: RegimeImpatriati,
  redditoLavoroDipendente: number,
  regimeImpatriatiMinorenni: boolean,
): DettaglioRegimeImpatriati | null {
  if (regime === 'nessuno') return null;

  const parametri = REGIMI_IMPATRIATI[regime];
  const esenzioneMinorenni = regimeImpatriatiMinorenni
    ? parametri.percentualeEsenzioneMinorenni
    : undefined;
  const percentualeEsenzione = esenzioneMinorenni ?? parametri.percentualeEsenzione;
  const redditoAgevolabile = Math.min(
    Math.max(0, redditoLavoroDipendente),
    parametri.tettoRedditoAgevolabile ?? Infinity,
  );

  return {
    regime,
    percentualeEsenzione,
    redditoAgevolabile,
    importoEsente: redditoAgevolabile * percentualeEsenzione,
    haFigliMinorenni: esenzioneMinorenni !== undefined,
  };
}
