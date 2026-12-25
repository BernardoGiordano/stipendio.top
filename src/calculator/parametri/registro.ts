import { PARAMETRI_2026 } from './2026';
import type { ParametriFiscali } from './types';

/** Un elemento per ogni anno fiscale implementato: è l'unica fonte degli anni selezionabili */
export const PARAMETRI_PER_ANNO: readonly ParametriFiscali[] = [PARAMETRI_2026];

export function parametriFiscali(anno: number): ParametriFiscali | undefined {
  return PARAMETRI_PER_ANNO.find((parametri) => parametri.anno === anno);
}
