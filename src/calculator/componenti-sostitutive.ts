import type { ComponentiSostitutive, DettaglioComponenteSostitutiva } from './types';

// L. 197/2022, art. 1, c. 58-62, come modificata dalla L. 207/2024, art. 1, c. 520.
const MANCE_DAL_2025 = { aliquota: 0.05, sogliaReddito: 75_000, quotaReddito: 0.3 };

// L. 199/2025, art. 1, c. 7 e 10-11 (sostitutive), c. 18-21 (trattamento integrativo).
const REGOLE_2026 = {
  incrementiCcnl: { aliquota: 0.05, sogliaReddito: 33_000, rinnoviDal: 2024, rinnoviAl: 2026 },
  maggiorazioniTurni: { aliquota: 0.15, sogliaReddito: 40_000, limite: 1_500 },
  turismo: { aliquota: 0.15, sogliaReddito: 40_000, periodo: '1° gennaio–30 settembre' },
};

export const VOCE_TURISMO = 'Trattamento integrativo speciale turismo';

export function regoleComponentiSostitutive(anno: number) {
  return {
    ...(anno === 2026 ? REGOLE_2026 : undefined),
    mance: anno >= 2025 ? MANCE_DAL_2025 : undefined,
  };
}

function importo(valore = 0): number {
  return Number.isFinite(valore) ? Math.max(0, valore) : 0;
}

export function calcolaQuoteComponentiSostitutive(
  anno: number,
  ral: number,
  retribuzioneVariabile: number,
  dati: ComponentiSostitutive | undefined,
) {
  const regole = regoleComponentiSostitutive(anno);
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
