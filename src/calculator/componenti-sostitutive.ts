import type { ParametriComponentiSostitutive } from './parametri/types';
import type { ComponentiSostitutive, DettaglioComponenteSostitutiva } from './types';

export const VOCE_TURISMO = 'Trattamento integrativo speciale turismo';

function importo(valore = 0): number {
  return Number.isFinite(valore) ? Math.max(0, valore) : 0;
}

export function calcolaQuoteComponentiSostitutive(
  ral: number,
  retribuzioneVariabile: number,
  dati: ComponentiSostitutive | undefined,
  regole: ParametriComponentiSostitutive,
) {
  const reddito = dati?.redditoAnnoPrecedente ?? NaN;
  const entroSoglia = (soglia: number) => reddito >= 0 && reddito <= soglia;
  // Incrementi e turni ammettono la rinuncia del lavoratore (L. 199/2025, art. 1, c. 7 e 10-11):
  // l'importo resta nel lordo e nei contributi e torna a IRPEF e addizionali ordinarie
  const aliquota = (
    regola: { sogliaReddito: number; aliquota: number } | undefined,
    rinuncia = false,
  ) => (regola && !rinuncia && entroSoglia(regola.sogliaReddito) ? regola.aliquota : 0);
  const incrementiCcnl = Math.min(importo(dati?.incrementiCcnl), importo(ral));
  const maggiorazioniTurni = importo(dati?.maggiorazioniTurni);
  const mance = importo(dati?.mance);
  const manceAgevolate =
    regole.mance && entroSoglia(regole.mance.sogliaReddito) && !dati?.rinunciaMance
      ? Math.min(mance, importo(dati?.redditoCompartoMance) * regole.mance.quotaReddito)
      : 0;

  return {
    incrementiCcnl,
    maggiorazioniTurni,
    mance,
    manceAgevolate,
    aliquotaCcnl: aliquota(regole.incrementiCcnl, dati?.rinunciaIncrementiCcnl),
    limiteTurni: regole.maggiorazioniTurni?.limite ?? 0,
    aliquotaTurni: aliquota(regole.maggiorazioniTurni, dati?.rinunciaMaggiorazioniTurni),
    aliquotaMance: regole.mance?.aliquota ?? 0,
    bonusTurismo:
      Math.min(
        importo(dati?.retribuzioneAgevolabileTurismo),
        importo(ral) + retribuzioneVariabile,
      ) * aliquota(regole.turismo),
  };
}

export function dettaglioComponenteSostitutiva(
  descrizione: string,
  lordo: number,
  contributi: number,
  aliquota: number,
  limite = Infinity,
  quotaEsenteRegime = 0,
): DettaglioComponenteSostitutiva {
  const nettoContributi = Math.max(0, lordo - contributi);

  // Con un regime per il rientro la sostitutiva colpisce la sola quota imponibile (circ. AdE 2/E/2026)
  const importoEsente = nettoContributi * quotaEsenteRegime;
  const imponibile = nettoContributi - importoEsente;
  const imponibileSostitutiva = aliquota > 0 ? Math.min(imponibile, limite) : 0;
  return {
    descrizione,
    lordo,
    importoEsente,
    imponibileSostitutiva,
    imponibileOrdinario: imponibile - imponibileSostitutiva,
    aliquota,
    impostaSostitutiva: imponibileSostitutiva * aliquota,
  };
}
