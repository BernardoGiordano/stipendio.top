import { ADDIZIONALI_COMUNALI as COMUNALI_2026 } from './2026.comunali';
import type { AddizionaleComunale } from './addizionali';

const LIMITI_IRPEF_2026 = [28_000, 50_000, Infinity];
const LIMITI_IRPEF_2027 = [28_000, 55_000, Infinity];

/**
 * I comuni con i tre scaglioni IRPEF del 2026 passano a quelli del 2027 con le stesse aliquote, se
 * non deliberano entro il 15 febbraio 2027 (legge di bilancio 2027, art. 1, c. 797).
 */
export function conScaglioni2027(comune: AddizionaleComunale): AddizionaleComunale {
  if (
    !('s' in comune) ||
    comune.s.length !== LIMITI_IRPEF_2026.length ||
    comune.s.some(({ l }, i) => l !== LIMITI_IRPEF_2026[i])
  ) {
    return comune;
  }
  return { ...comune, s: comune.s.map(({ a }, i) => ({ l: LIMITI_IRPEF_2027[i], a })) };
}

/**
 * Il CSV 2027 del MEF è ancora vuoto, quindi i comuni partono dai dati 2026. Un secondo elenco
 * generato aggiungerebbe oltre 400 kB al bundle.
 */
export const ADDIZIONALI_COMUNALI_2027: Readonly<Record<string, AddizionaleComunale>> =
  Object.fromEntries(
    Object.entries(COMUNALI_2026).map(([codice, comune]) => [codice, conScaglioni2027(comune)]),
  );
