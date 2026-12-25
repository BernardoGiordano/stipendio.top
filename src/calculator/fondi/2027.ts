import type { FondoContrattualeId } from '../types';
import { CONVENZIONALE_NEGRI, FONDI_2026 } from './2026';
import type { FondoContrattuale, ParametriFondi } from './fondi';

/** Valori diversi dal 2026 */
const MODIFICHE: Partial<Record<FondoContrattualeId, Partial<FondoContrattuale>>> = {
  // Rinnovo CCNL Dirigenti Terziario del 5 novembre 2025
  fondoMarioNegri: {
    contributoDatore: 0.1543 * CONVENZIONALE_NEGRI,
    calcoloContributoDatore: '12,86% ordinario + 2,57% integrativo di 59.224,54 euro',
  },
  // CCNL Turismo 2024, sei mesi per ciascun importo
  fondoFast: {
    contributoDatore: 138,
    calcoloContributoDatore: '10 euro/mese, 13 euro/mese dal 1° luglio 2027',
  },
};

/** Fondi che non hanno ancora pubblicato i contributi 2027 */
const IN_ATTESA: readonly FondoContrattualeId[] = ['fasdac', 'fasi', 'sanimpresa'];

const NOTA_IN_ATTESA = 'Importi del 2026, quelli del 2027 non sono ancora pubblicati.';

export const FONDI_2027: ParametriFondi = {
  ...FONDI_2026,
  contrattuali: FONDI_2026.contrattuali.map((fondo) => ({
    ...fondo,
    ...MODIFICHE[fondo.id],
    ...(IN_ATTESA.includes(fondo.id) && {
      note: [fondo.note, NOTA_IN_ATTESA].filter(Boolean).join(' '),
    }),
  })),
};
