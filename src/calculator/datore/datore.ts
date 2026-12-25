import type {
  DettaglioContributiDatore,
  MotivoTempoDeterminato,
  OpzioniDatore,
  TipoContratto,
  TipoEsoneroContributivo,
  VoceEntrata,
} from '../types';

/**
 * Contratti a termine esclusi dal contributo addizionale NASpI e dall'aumento per rinnovo
 * (art. 2, c. 29, L. 92/2012; Circolare INPS 121/2019, par. 2.4; Messaggio INPS 483/2025)
 */
const MOTIVI_ESENTI_NASPI: readonly MotivoTempoDeterminato[] = ['sostituzione', 'stagionale'];

/** Descrizione della voce dei contributi INPS datore, al netto dell'esonero */
export const VOCE_INPS_DATORE = 'Contributi INPS Datore';

/** Esonero con quota e tetto mensile fissati dalla norma */
export interface EsoneroPredefinito {
  id: Exclude<TipoEsoneroContributivo, 'personalizzato'>;
  nome: string;
  /** Quota esonerata dei contributi INPS datore */
  percentuale: number;
  /** Tetto mensile (€) */
  tettoMensile: number;
  descrizione: string;
}

export interface ParametriDatore {
  aliquoteInps: {
    /** Quota IVS (FPLD) inclusa nelle aliquote, l'unica soggetta al massimale contributivo */
    ivs: number;
    /** Operai e impiegati senza CIGS */
    base: number;
    conCigs: number;
    /** Aliquota agevolata, comprende il premio INAIL */
    apprendista: number;
    /** Primo e secondo anno di apprendistato in aziende fino a 9 dipendenti */
    apprendistaFinoA9Dipendenti: readonly number[];
    /** Dirigenti senza CIGS */
    dirigente: number;
    dirigenteConCigs: number;
  };
  /** Contributo addizionale NASpI sui contratti a tempo determinato */
  addizionaleNaspi: { aliquota: number; aumentoPerRinnovo: number };
  /** Aliquota sui contributi datore a previdenza complementare e assistenza sanitaria */
  contributoSolidarieta: number;
  /** Riduzione dell'aliquota IVS datore sulla quota decontribuita del premio di risultato */
  riduzioneAliquotaPremioRisultato: number;
  tfr: {
    divisore: number;
    /**
     * Contributo aggiuntivo IVS, compreso nell'aliquota datore, che il datore recupera sulla quota
     * di TFR. Non è dovuto per gli apprendisti.
     */
    contributoAggiuntivoIvs: number;
  };
  /** Esoneri per le assunzioni */
  esoneri: readonly EsoneroPredefinito[];
}

export interface InputCostiDatore {
  ral: number;
  /** Indennità non occasionale oltre la RAL, utile al TFR (art. 2120, c. 2, c.c.) */
  indennitaUtileTfr?: number;
  /** Parte della retribuzione variabile utile al TFR */
  retribuzioneVariabileUtileTfr?: number;
  tipoContratto: TipoContratto;
  aziendaConCigs: boolean;
  isDirigente: boolean;
  /** Imponibile previdenziale intero, base delle contribuzioni minori, NASpI e INAIL */
  imponibilePrevidenziale: number;
  /** Imponibile entro il massimale contributivo, base della quota IVS */
  imponibileEntroMassimale: number;
  /** Contributi datore a previdenza complementare e assistenza sanitaria */
  baseContributoSolidarieta: number;
  /** Quota del premio di risultato con aliquota IVS ridotta di 20 punti (max €800) */
  quotaPremioDecontribuita?: number;
  opzioni: OpzioniDatore | undefined;
}

export interface CalcoloCostiDatore {
  /** INPS, addizionale NASpI, solidarietà, INAIL e TFR: pagati dal datore e accantonati */
  entrate: VoceEntrata[];
  dettaglio: DettaglioContributiDatore;
}

function calcolaAliquotaInpsDatore(
  tipoContratto: TipoContratto,
  aziendaConCigs: boolean,
  isDirigente: boolean,
  opzioni: OpzioniDatore | undefined,
  aliquote: ParametriDatore['aliquoteInps'],
): number {
  if (tipoContratto === 'apprendistato') {
    if (opzioni?.apprendistatoFinoA9Dipendenti) {
      const anno = opzioni.annoApprendistato ?? 3;
      return aliquote.apprendistaFinoA9Dipendenti[anno - 1] ?? aliquote.apprendista;
    }
    return aliquote.apprendista;
  }
  if (isDirigente) {
    return aziendaConCigs ? aliquote.dirigenteConCigs : aliquote.dirigente;
  }
  return aziendaConCigs ? aliquote.conCigs : aliquote.base;
}

/**
 * Contributi INPS a carico del datore. Il massimale contributivo (art. 2, c. 18, L. 335/1995)
 * limita la sola quota IVS: le contribuzioni minori (NASpI, CUAF, malattia, maternità, CIG,
 * Fondo di garanzia TFR) restano dovute sull'intero imponibile. L'aliquota apprendisti è
 * forfettaria e si applica per intero all'imponibile entro il massimale.
 */
function calcolaContributiInpsDatore(
  imponibileLordo: number,
  imponibileEntroMassimale: number,
  aliquota: number,
  tipoContratto: TipoContratto,
  aliquotaIvs: number,
): number {
  if (tipoContratto === 'apprendistato') {
    return imponibileEntroMassimale * aliquota;
  }
  const quotaIvs = Math.min(aliquota, aliquotaIvs);
  return imponibileEntroMassimale * quotaIvs + imponibileLordo * (aliquota - quotaIvs);
}

/** Mesi interi tra 0 e 12, 12 se non indicati */
function mesiNellAnno(mesi: number | undefined): number {
  return Math.min(12, Math.max(0, Math.round(mesi ?? 12)));
}

/**
 * Esonero sui contributi INPS datore, esclusi INAIL, addizionale NASpI e solidarietà. Il calcolo
 * è annuo: la quota si applica ai contributi dei mesi di esonero, nel limite del tetto mensile
 * moltiplicato per gli stessi mesi.
 */
function calcolaEsonero(
  contributiInps: number,
  opzioni: OpzioniDatore | undefined,
  esoneri: readonly EsoneroPredefinito[],
): number {
  const esonero = opzioni?.esonero;
  if (!esonero) return 0;

  const predefinito = esoneri.find((e) => e.id === esonero.tipo);
  const percentuale = predefinito
    ? predefinito.percentuale
    : Math.min(100, Math.max(0, esonero.percentuale ?? 0)) / 100;
  const tettoMensile = predefinito ? predefinito.tettoMensile : (esonero.tettoMensile ?? 0);
  const mesi = mesiNellAnno(esonero.mesi);

  const quota = contributiInps * percentuale * (mesi / 12);
  return tettoMensile > 0 ? Math.min(quota, tettoMensile * mesi) : quota;
}

function aliquotaAddizionaleNaspi(
  tipoContratto: TipoContratto,
  opzioni: OpzioniDatore | undefined,
  { aliquota, aumentoPerRinnovo }: ParametriDatore['addizionaleNaspi'],
): number {
  if (tipoContratto !== 'determinato') return 0;
  if (MOTIVI_ESENTI_NASPI.includes(opzioni?.motivoTempoDeterminato ?? 'ordinario')) return 0;
  const rinnovi = Math.max(0, Math.round(opzioni?.rinnoviTempoDeterminato ?? 0));
  return aliquota + rinnovi * aumentoPerRinnovo;
}

export function calcolaCostiDatore(
  input: InputCostiDatore,
  parametri: ParametriDatore,
): CalcoloCostiDatore {
  const {
    ral,
    indennitaUtileTfr = 0,
    retribuzioneVariabileUtileTfr = 0,
    tipoContratto,
    aziendaConCigs,
    isDirigente,
    imponibilePrevidenziale,
    imponibileEntroMassimale,
    baseContributoSolidarieta,
    quotaPremioDecontribuita = 0,
    opzioni,
  } = input;
  const apprendista = tipoContratto === 'apprendistato';

  // INPS datore, ridotto dell'eventuale esonero
  const aliquotaInps = calcolaAliquotaInpsDatore(
    tipoContratto,
    aziendaConCigs,
    isDirigente,
    opzioni,
    parametri.aliquoteInps,
  );
  const contributiInpsLordi = calcolaContributiInpsDatore(
    imponibilePrevidenziale,
    imponibileEntroMassimale,
    aliquotaInps,
    tipoContratto,
    parametri.aliquoteInps.ivs,
  );
  // Sulla quota decontribuita del premio di risultato l'aliquota scende di 20 punti
  // (art. 55 D.L. 50/2017); l'esonero si applica ai contributi residui
  const decontribuzionePremio =
    quotaPremioDecontribuita * Math.min(parametri.riduzioneAliquotaPremioRisultato, aliquotaInps);
  const esonero = calcolaEsonero(
    contributiInpsLordi - decontribuzionePremio,
    opzioni,
    parametri.esoneri,
  );

  // Addizionale NASpI: contribuzione minore, dovuta sull'intero imponibile
  const aliquotaNaspi = aliquotaAddizionaleNaspi(
    tipoContratto,
    opzioni,
    parametri.addizionaleNaspi,
  );
  const addizionaleNaspi = imponibilePrevidenziale * aliquotaNaspi;

  // INAIL: stessa base imponibile INPS, senza massimale. Per gli apprendisti il premio è
  // compreso nell'aliquota INPS (art. 1, c. 773, L. 296/2006)
  const tassoInail = apprendista ? 0 : Math.max(0, opzioni?.tassoInail ?? 0) / 1000;
  const premioInail = imponibilePrevidenziale * tassoInail;

  const contributoSolidarieta = baseContributoSolidarieta * parametri.contributoSolidarieta;

  // TFR al netto dello 0,50% IVS già versato con i contributi datore. Se l'esonero copre i
  // contributi, lo 0,50% non è versato e non si recupera (Messaggio INPS 1817/2019): la riduzione
  // segue la quota di contributi non esonerata
  const tfrLordo =
    (ral + indennitaUtileTfr + retribuzioneVariabileUtileTfr) / parametri.tfr.divisore;
  const quotaNonEsonerata = contributiInpsLordi > 0 ? 1 - esonero / contributiInpsLordi : 1;
  const riduzioneTfr = apprendista
    ? 0
    : Math.min(
        tfrLordo,
        imponibileEntroMassimale * parametri.tfr.contributoAggiuntivoIvs * quotaNonEsonerata,
      );

  const voce = (
    descrizione: string,
    importo: number,
    categoria: VoceEntrata['categoria'],
    aliquota?: number,
  ): VoceEntrata => ({
    descrizione,
    importo,
    categoria,
    pagatore: 'datore',
    destinazione: 'accantonata',
    ...(aliquota !== undefined && { aliquota }),
  });

  return {
    entrate: [
      voce(
        VOCE_INPS_DATORE,
        contributiInpsLordi - decontribuzionePremio - esonero,
        'contributiDatore',
        aliquotaInps,
      ),
      voce('Addizionale NASpI', addizionaleNaspi, 'contributiDatore', aliquotaNaspi),
      voce(
        'Contributo di solidarietà',
        contributoSolidarieta,
        'contributiDatore',
        parametri.contributoSolidarieta,
      ),
      voce('Premio INAIL', premioInail, 'inail', tassoInail),
      voce('TFR', tfrLordo - riduzioneTfr, 'tfr'),
    ],
    dettaglio: {
      aliquotaInps,
      contributiInpsLordi,
      esonero,
      decontribuzionePremio,
      aliquotaAddizionaleNaspi: aliquotaNaspi,
      addizionaleNaspi,
      tassoInail,
      premioInail,
      baseContributoSolidarieta,
      contributoSolidarieta,
      tfrLordo,
      riduzioneTfr,
    },
  };
}
