import { AnnoFiscale, InputCalcoloStipendio, OutputCalcoloStipendio } from './types';
import { CalcolatoreStipendio } from './impl/stipendio';
import { PARAMETRI_PER_ANNO } from './parametri/registro';

const calculators = new Map<number, CalcolatoreStipendio>(
  PARAMETRI_PER_ANNO.map((parametri) => [parametri.anno, new CalcolatoreStipendio(parametri)]),
);

/** Anni fiscali con un calcolatore registrato, in ordine crescente */
export const ANNI_FISCALI_SUPPORTATI: readonly AnnoFiscale[] = PARAMETRI_PER_ANNO.map(
  ({ anno }) => anno,
).sort((a, b) => a - b);

export function isAnnoFiscaleSupportato(anno: unknown): anno is AnnoFiscale {
  return typeof anno === 'number' && calculators.has(anno);
}

/** Anni con valori definitivi, in ordine crescente */
const ANNI_DEFINITIVI: readonly AnnoFiscale[] = PARAMETRI_PER_ANNO.filter(
  ({ provvisorio }) => provvisorio === undefined,
)
  .map(({ anno }) => anno)
  .sort((a, b) => a - b);

/**
 * L'anno proposto all'apertura: quello in corso se ha valori definitivi, altrimenti il più
 * recente che lo precede o, se l'anno in corso viene prima di tutti, il primo disponibile.
 */
export function annoFiscalePredefinito(annoCorrente: number): AnnoFiscale {
  const precedenti = ANNI_DEFINITIVI.filter((anno) => anno <= annoCorrente);
  return precedenti.at(-1) ?? ANNI_DEFINITIVI[0];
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
