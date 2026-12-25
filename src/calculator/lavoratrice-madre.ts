import type { ParametriLavoratriceMadre } from './parametri/types';
import type { InputCalcoloStipendio } from './types';

export const VOCE_BONUS_MAMME = 'Bonus mamme (erogato dall’INPS)';

/** Circolari INPS 27/2024, 139/2025 e 106/2026 */
export function agevolazioneLavoratriceMadre(
  {
    tipoContratto,
    lavoratriceMadre,
  }: Pick<InputCalcoloStipendio, 'tipoContratto' | 'lavoratriceMadre'>,
  {
    esoneroTreFigli,
    bonusMensile,
    sogliaRedditoBonus,
    sogliaRedditoTreFigli,
  }: ParametriLavoratriceMadre,
) {
  if (!lavoratriceMadre || tipoContratto === 'borsaDiStudio') return null;

  const { numeroFigli, etaFiglioPiuPiccolo, mesiSpettanti = 12 } = lavoratriceMadre;
  if (
    !Number.isInteger(numeroFigli) ||
    numeroFigli < 2 ||
    !Number.isInteger(etaFiglioPiuPiccolo) ||
    etaFiglioPiuPiccolo < 0 ||
    !Number.isInteger(mesiSpettanti) ||
    mesiSpettanti < 1 ||
    mesiSpettanti > 12
  ) {
    return null;
  }

  const almenoTreFigli = numeroFigli >= 3;
  if (etaFiglioPiuPiccolo >= (almenoTreFigli ? 18 : 10)) return null;

  // L'INPS include l'apprendistato tra i contratti a tempo indeterminato.
  const tempoIndeterminato = tipoContratto === 'indeterminato' || tipoContratto === 'apprendistato';
  if (almenoTreFigli && tempoIndeterminato && esoneroTreFigli) {
    return { tipo: 'esonero', mesiSpettanti } as const;
  }

  if (bonusMensile !== undefined) {
    return {
      tipo: 'bonus',
      importo: bonusMensile * mesiSpettanti,
      sogliaReddito: almenoTreFigli && !sogliaRedditoTreFigli ? Infinity : sogliaRedditoBonus,
    } as const;
  }

  return null;
}

/**
 * Stima per periodi di paga mensili. Ogni mensilità aggiuntiva è versata insieme a
 * una mensilità ordinaria distinta e condivide con essa il tetto di quel mese.
 * Per periodi parziali, la quota sulle aggiuntive è proporzionale ai mesi spettanti.
 */
export function calcolaEsoneroMadri(
  contributiIvs: number,
  ivsPerAggiuntiva: number,
  numeroAggiuntive: number,
  mesiSpettanti: number,
  tettoMensile: number,
) {
  const ivsOrdinaria = (contributiIvs - numeroAggiuntive * ivsPerAggiuntiva) / 12;
  const esoneroOrdinaria = Math.min(ivsOrdinaria, tettoMensile);
  const esoneroPerAggiuntiva =
    (Math.min(ivsPerAggiuntiva, tettoMensile - esoneroOrdinaria) * mesiSpettanti) / 12;
  return {
    totale: esoneroOrdinaria * mesiSpettanti + esoneroPerAggiuntiva * numeroAggiuntive,
    perAggiuntiva: esoneroPerAggiuntiva,
  };
}

export function spettaBonusMamme(redditoLavoro: number, sogliaReddito: number): boolean {
  return Math.round(redditoLavoro * 100) <= sogliaReddito * 100;
}
