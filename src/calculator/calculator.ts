import { AnnoFiscale, InputCalcoloStipendio, OutputCalcoloStipendio } from './types';
import { Calculator2026 } from './impl/2026';

export interface StipendioCalculator {
  calcolaStipendioNetto(input: InputCalcoloStipendio): OutputCalcoloStipendio;
}

/** Un calcolatore per ogni anno fiscale implementato: è l'unica fonte degli anni selezionabili */
const calculators = new Map<number, StipendioCalculator>([[2026, new Calculator2026()]]);

/** Anni fiscali con un calcolatore registrato, in ordine crescente */
export const ANNI_FISCALI_SUPPORTATI: readonly AnnoFiscale[] = [...calculators.keys()]
  .sort((a, b) => a - b)
  .map((anno) => anno as AnnoFiscale);

export function isAnnoFiscaleSupportato(anno: unknown): anno is AnnoFiscale {
  return typeof anno === 'number' && calculators.has(anno);
}

/**
 * L'anno proposto all'apertura: quello in corso se implementato, altrimenti il più recente
 * che lo precede o, se l'anno in corso viene prima di tutti, il primo disponibile.
 */
export function annoFiscalePredefinito(annoCorrente: number): AnnoFiscale {
  const precedenti = ANNI_FISCALI_SUPPORTATI.filter((anno) => anno <= annoCorrente);
  return precedenti.at(-1) ?? ANNI_FISCALI_SUPPORTATI[0];
}

/** Richiesta per un anno senza calcolatore: i parametri di un altro anno darebbero un netto errato */
export class AnnoFiscaleNonSupportatoError extends Error {
  constructor(readonly annoFiscale: unknown) {
    super(
      `Anno fiscale ${String(annoFiscale)} non supportato. ` +
        `Anni disponibili: ${ANNI_FISCALI_SUPPORTATI.join(', ')}.`,
    );
    this.name = 'AnnoFiscaleNonSupportatoError';
  }
}

/**
 * Calcola lo stipendio netto completo a partire dal RAL
 *
 * @param input - Oggetto contenente tutti i parametri di input
 * @returns Oggetto con tutti i dettagli del calcolo e gli importi netti
 * @throws AnnoFiscaleNonSupportatoError se nessun calcolatore copre `input.annoFiscale`
 */
export function calcolaStipendioNetto(input: InputCalcoloStipendio): OutputCalcoloStipendio {
  const calculator = calculators.get(input.annoFiscale);
  if (!calculator) {
    throw new AnnoFiscaleNonSupportatoError(input.annoFiscale);
  }
  return calculator.calcolaStipendioNetto(input);
}
