import type { ParametriPrimoImpiego } from './parametri/types';
import type { DettaglioPrimoImpiego, InputCalcoloStipendio, RegimeImpatriati } from './types';

/**
 * La regola dell'anno, se spetta. Il contratto è a tempo indeterminato, compreso l'apprendistato
 * (art. 41 D.Lgs. 81/2015), e l'esenzione non si cumula con i regimi per il rientro.
 */
export function regolaPrimoImpiego(
  {
    primoImpiegoStabile,
    tipoContratto,
  }: Pick<InputCalcoloStipendio, 'primoImpiegoStabile' | 'tipoContratto'>,
  regimeRientro: RegimeImpatriati,
  regola: ParametriPrimoImpiego | undefined,
): ParametriPrimoImpiego | undefined {
  const tempoIndeterminato = tipoContratto === 'indeterminato' || tipoContratto === 'apprendistato';
  return primoImpiegoStabile && tempoIndeterminato && regimeRientro === 'nessuno'
    ? regola
    : undefined;
}

/** Oltre il limite annuo il reddito concorre per intero */
export function calcolaPrimoImpiego(
  regola: ParametriPrimoImpiego | undefined,
  redditoLavoroDipendente: number,
): DettaglioPrimoImpiego | null {
  if (!regola) return null;

  const { percentualeEsenzione, limiteReddito } = regola;
  const redditoAgevolabile = Math.min(Math.max(0, redditoLavoroDipendente), limiteReddito);
  return {
    percentualeEsenzione,
    redditoAgevolabile,
    importoEsente: redditoAgevolabile * percentualeEsenzione,
  };
}
