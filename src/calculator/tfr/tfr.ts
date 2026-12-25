import type { DestinazioneTfr, DettaglioTfr, OpzioniTfr } from '../types';

/** Inflazione FOI annua attesa se non indicata, in percentuale (obiettivo BCE) */
export const INFLAZIONE_ATTESA_DEFAULT = 2;

export interface ParametriTfr {
  /**
   * Rivalutazione annua del TFR accantonato: quota fissa più una quota dell'aumento dell'indice FOI
   * ISTAT, dicembre su dicembre. Se l'indice scende la quota variabile è zero. Si applica al fondo
   * accantonato al 31 dicembre dell'anno precedente.
   */
  rivalutazione: { fissa: number; quotaInflazione: number };
  /** Imposta sulla rivalutazione, a carico del lavoratore e trattenuta dal fondo TFR */
  impostaSostitutivaRivalutazione: number;
  /**
   * Ritenuta sulla prestazione del fondo pensione: aliquota base ridotta per ogni anno di
   * partecipazione oltre `anniPieni`, fino alla minima
   */
  aliquotaFondoPensione: {
    base: number;
    anniPieni: number;
    riduzioneAnnua: number;
    minima: number;
  };
  /**
   * Detrazione sul TFR: piena fino a `sogliaPiena`, poi `intermedia` più una quota decrescente di
   * `variabile` fino a `sogliaIntermedia`, infine una quota decrescente di `intermedia` fino a
   * zero a `sogliaFinale`
   */
  detrazione: {
    piena: number;
    sogliaPiena: number;
    intermedia: number;
    variabile: number;
    sogliaIntermedia: number;
    sogliaFinale: number;
  };
}

export interface InputTfr {
  /** Quota annua accantonata: RAL / 13,5 meno lo 0,50% IVS recuperato dal datore */
  quotaAnnua: number;
  opzioni: OpzioniTfr | undefined;
  /** IRPEF lorda per scaglioni dell'anno della cessazione, senza detrazioni */
  irpefLorda: (imponibile: number) => number;
}

/** Detrazione del D.M. 20 marzo 2008 in base al reddito di riferimento */
function detrazioneTfr(redditoRiferimento: number, d: ParametriTfr['detrazione']): number {
  if (redditoRiferimento <= d.sogliaPiena) return d.piena;
  if (redditoRiferimento <= d.sogliaIntermedia) {
    return (
      d.intermedia +
      (d.variabile * (d.sogliaIntermedia - redditoRiferimento)) /
        (d.sogliaIntermedia - d.sogliaPiena)
    );
  }
  if (redditoRiferimento <= d.sogliaFinale) {
    return (
      (d.intermedia * (d.sogliaFinale - redditoRiferimento)) / (d.sogliaFinale - d.sogliaIntermedia)
    );
  }
  return 0;
}

/** Aliquota sulla prestazione del fondo pensione per gli anni di partecipazione */
function aliquotaFondoPensione(
  anniPartecipazione: number,
  a: ParametriTfr['aliquotaFondoPensione'],
): number {
  const anniOltre = Math.max(0, anniPartecipazione - a.anniPieni);
  return Math.max(a.minima, a.base - anniOltre * a.riduzioneAnnua);
}

/** Tasso di rivalutazione annuo del TFR per un'inflazione FOI attesa (in percentuale) */
function tassoRivalutazioneTfr(
  inflazioneAttesa: number,
  { fissa, quotaInflazione }: ParametriTfr['rivalutazione'],
): number {
  return fissa + quotaInflazione * Math.max(0, inflazioneAttesa / 100);
}

/**
 * Stima del TFR netto alla cessazione, a RAL costante per gli anni di servizio indicati.
 *
 * TFR in azienda (o al Fondo di Tesoreria INPS): ogni anno il fondo accantonato al 31 dicembre
 * precedente si rivaluta e la rivalutazione sconta l'imposta sostitutiva del 17%, trattenuta dal
 * fondo. Alla cessazione le quote accantonate, al netto delle rivalutazioni già tassate, sono
 * soggette a tassazione separata (art. 17, c. 1, lett. a, e art. 19 TUIR): l'aliquota media
 * IRPEF si calcola sul reddito di riferimento, cioè l'imponibile diviso gli anni di servizio e
 * moltiplicato per dodici, con gli scaglioni dell'anno della cessazione; l'imposta è ridotta
 * della detrazione del D.M. 20 marzo 2008. L'Agenzia delle Entrate riliquida poi l'imposta con
 * l'aliquota media dei cinque anni precedenti.
 *
 * TFR al fondo pensione: niente rivalutazione legale (i rendimenti del fondo, tassati a parte,
 * non sono stimati); la prestazione è tassata al 15%, ridotto fino al 9% con l'anzianità di
 * iscrizione, che si assume pari agli anni di servizio.
 */
export function calcolaTfr(
  { quotaAnnua, opzioni, irpefLorda }: InputTfr,
  parametri: ParametriTfr,
): DettaglioTfr {
  const anniServizio = Math.max(1, Math.round(opzioni?.anniServizio ?? 1));
  const destinazione: DestinazioneTfr = opzioni?.destinazione ?? 'azienda';
  const inflazioneAttesa = opzioni?.inflazioneAttesa ?? INFLAZIONE_ATTESA_DEFAULT;
  const quoteAccantonate = quotaAnnua * anniServizio;

  let tassoRivalutazione = 0;
  let rivalutazione = 0;
  let impostaSostitutiva = 0;
  if (destinazione === 'azienda') {
    tassoRivalutazione = tassoRivalutazioneTfr(inflazioneAttesa, parametri.rivalutazione);
    let fondo = 0;
    for (let anno = 1; anno <= anniServizio; anno++) {
      const rivalutazioneAnno = fondo * tassoRivalutazione;
      const impostaAnno = rivalutazioneAnno * parametri.impostaSostitutivaRivalutazione;
      rivalutazione += rivalutazioneAnno;
      impostaSostitutiva += impostaAnno;
      fondo += rivalutazioneAnno - impostaAnno + quotaAnnua;
    }
  }
  const montanteLordo = quoteAccantonate + rivalutazione - impostaSostitutiva;

  // Le rivalutazioni, già tassate, restano fuori dall'imponibile e dal reddito di riferimento
  const redditoRiferimento = (quoteAccantonate * 12) / anniServizio;
  let aliquota: number;
  let detrazione = 0;
  if (destinazione === 'azienda') {
    aliquota = redditoRiferimento > 0 ? irpefLorda(redditoRiferimento) / redditoRiferimento : 0;
  } else {
    aliquota = aliquotaFondoPensione(anniServizio, parametri.aliquotaFondoPensione);
  }
  const impostaLorda = quoteAccantonate * aliquota;
  if (destinazione === 'azienda') {
    detrazione = Math.min(impostaLorda, detrazioneTfr(redditoRiferimento, parametri.detrazione));
  }
  const imposta = impostaLorda - detrazione;
  const nettoTotale = montanteLordo - imposta;
  const lordoMaturato = quoteAccantonate + rivalutazione;

  return {
    destinazione,
    anniServizio,
    quotaAnnua,
    quoteAccantonate,
    tassoRivalutazione,
    rivalutazione,
    impostaSostitutiva,
    montanteLordo,
    redditoRiferimento,
    aliquota,
    impostaLorda,
    detrazione,
    imposta,
    nettoTotale,
    nettoAnnuo: nettoTotale / anniServizio,
    aliquotaEffettiva: lordoMaturato > 0 ? (imposta + impostaSostitutiva) / lordoMaturato : 0,
  };
}
