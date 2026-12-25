import type { DatiAddizionali } from '../addizionali/addizionali';
import type { ParametriDatore } from '../datore/datore';
import type { ParametriFondi } from '../fondi/fondi';
import type { ParametriTfr } from '../tfr/tfr';
import type { AnnoFiscale, TipoOnereDetraibile, VittoAlloggioACarico } from '../types';

/** Scaglione progressivo: `limite` è l'estremo superiore, Infinity nell'ultimo */
export interface Scaglione {
  limite: number;
  aliquota: number;
}

/** Percentuale che spetta fino al limite incluso, Infinity nell'ultima fascia */
export interface FasciaPercentuale {
  limite: number;
  percentuale: number;
}

export interface ParametriAutoAziendale {
  /** Chilometri annui convenzionali */
  percorrenzaConvenzionale: number;
  percentualeElettrico: number;
  percentualeIbridoPlugIn: number;
  percentualeAltri: number;
  /** Percentuale fissa per i contratti stipulati entro il 30 giugno 2020 */
  percentualeContrattiEntroGiugno2020: number;
  /** Percentuali per emissioni di CO₂ (g/km) delle assegnazioni in salvaguardia */
  fasceCO2: readonly FasciaPercentuale[];
  /** Anni dalla prima immatricolazione oltre i quali spetta la maggiorazione */
  anniVetusta: number;
  maggiorazioneVetusta: number;
  maggiorazioneAccessori: number;
}

export interface ParametriCuneoFiscale {
  /** Reddito complessivo fino al quale spetta l'indennità esente */
  sogliaIndennita: number;
  /** Fasce sul reddito di lavoro dipendente annualizzato */
  percentualiIndennita: readonly FasciaPercentuale[];
  detrazioneBase: number;
  /** Reddito complessivo oltre il quale la detrazione decresce */
  sogliaDecalage: number;
  /** Reddito complessivo oltre il quale la detrazione si azzera */
  sogliaDetrazione: number;
}

export interface ParametriTrattamentoIntegrativo {
  importoMassimo: number;
  sogliaPiena: number;
  sogliaParziale: number;
  /** Riduzione della detrazione nella verifica di capienza */
  clausolaSalvaguardia: number;
}

/** Aliquote e soglie INPS a carico del lavoratore */
export interface ParametriContributiInps {
  base: number;
  quotaCigs: number;
  apprendista: number;
  /** Aliquota sulla retribuzione oltre la prima fascia pensionabile */
  aggiuntivo: number;
  sogliaAggiuntivo: number;
  massimale: number;
}

export interface ParametriDetrazioniLavoro {
  sogliaFascia1: number;
  sogliaFascia2: number;
  sogliaFascia3: number;
  importoFascia1: number;
  minimoIndeterminato: number;
  minimoDeterminato: number;
  /** Importo base della seconda e della terza fascia */
  importoBase: number;
  /** Importo che decresce lungo la seconda fascia */
  importoVariabileFascia2: number;
  /** Spetta oltre l'estremo inferiore e fino a quello superiore incluso */
  maggiorazione: { oltre: number; finoA: number; importo: number };
}

export interface ParametriDetrazioniFamiliari {
  limiteRedditoCarico: number;
  limiteRedditoFigliGiovani: number;
  /** Età massima, inclusa, del limite di reddito per i figli giovani */
  etaMassimaFigliGiovani: number;
  /** Età minima, inclusa, per la detrazione */
  etaMinimaFigli: number;
  /** Età dalla quale la detrazione spetta solo ai figli disabili */
  etaMassimaFigli: number;
  importoTeoricoFigli: number;
  coefficienteBaseFigli: number;
  incrementoPerFiglio: number;
  importoTeoricoAltri: number;
  coefficienteBaseAltri: number;
}

export interface ParametriDetrazioneConiuge {
  importoBaseFascia1: number;
  coefficienteRiduzioneFascia1: number;
  importoFissoFascia2: number;
  sogliaFascia1: number;
  sogliaFascia2: number;
  sogliaFascia3: number;
  /** Spettano oltre l'estremo inferiore e fino a quello superiore incluso */
  maggiorazioni: readonly { oltre: number; finoA: number; importo: number }[];
}

export interface ParametriTrasferta {
  /** Limite giornaliero esente dell'indennità in Italia */
  indennitaItalia: number;
  indennitaEstero: number;
  /** Riduzione del limite nel sistema misto */
  riduzione: Record<VittoAlloggioACarico, number>;
  /** Quota dell'indennità del trasfertista che concorre al reddito */
  quotaImponibileTrasfertista: number;
}

export interface ParametriPremioRisultato {
  aliquotaSostitutiva: number;
  /** Limite annuo dell'imponibile agevolabile, conversioni in welfare comprese */
  limite: number;
  /** Reddito di lavoro dipendente dell'anno precedente oltre il quale il regime non si applica */
  limiteRedditoAnnoPrecedente: number;
  /**
   * Quota del premio in denaro senza contributi lavoratore e con aliquota IVS datore ridotta, nei
   * contratti con coinvolgimento paritetico dei lavoratori
   */
  quotaDecontribuzione: number;
}

export interface ParametriGestioneSeparataBorse {
  /** Aliquota senza altra copertura pensionistica */
  aliquotaTotale: number;
  /** Aliquota con altra copertura pensionistica obbligatoria */
  aliquotaRidotta: number;
  quotaBorsista: number;
  quotaEnte: number;
}

/** Componenti a imposta sostitutiva. Un regime assente non si applica nell'anno */
export interface ParametriComponentiSostitutive {
  incrementiCcnl?: {
    aliquota: number;
    sogliaReddito: number;
    /** Anni di sottoscrizione dei rinnovi ammessi */
    rinnoviDal: number;
    rinnoviAl: number;
  };
  maggiorazioniTurni?: { aliquota: number; sogliaReddito: number; limite: number };
  turismo?: { aliquota: number; sogliaReddito: number; periodo: string };
  mance?: { aliquota: number; sogliaReddito: number; quotaReddito: number };
}

export interface RegolaOnere {
  /** Aliquota in percentuale */
  aliquota: number;
  fuoriMassimale?: boolean;
  riduzioneReddito?: boolean;
  riduzioneFissa?: boolean;
}

export interface ParametriOneriDetraibili {
  regole: Record<TipoOnereDetraibile, RegolaOnere>;
  massimale: {
    /** Reddito oltre il quale si applica il massimale di spesa */
    sogliaReddito: number;
    /** Spesa ammessa per fascia di reddito, prima del coefficiente familiare */
    fasce: readonly { limiteReddito: number; spesa: number }[];
    /** Coefficienti per zero, uno, due, tre o più figli a carico */
    coefficientiFamiliari: readonly number[];
  };
  /** La detrazione decresce tra i due redditi */
  riduzioneReddito: { oltre: number; finoA: number };
  /** Riduzione in cifra fissa delle detrazioni per i redditi alti */
  riduzioneFissa: { sogliaReddito: number; importo: number };
}

export interface ParametriLavoratriceMadre {
  /** L'esonero IVS per almeno tre figli si applica nell'anno */
  esoneroTreFigli: boolean;
  tettoEsoneroMensile: number;
  /** Bonus mensile erogato dall'INPS, assente se non previsto nell'anno */
  bonusMensile?: number;
  sogliaRedditoBonus: number;
  /** La soglia di reddito del bonus vale anche con almeno tre figli */
  sogliaRedditoTreFigli: boolean;
}

/** Esenzione sui redditi della prima assunzione a tempo indeterminato */
export interface ParametriPrimoImpiego {
  percentualeEsenzione: number;
  /** Reddito annuo massimo su cui si applica l'esenzione */
  limiteReddito: number;
  /** Il lavoratore non ha compiuto questa età all'assunzione */
  etaMassima: number;
  /** Anni di assunzione ammessi */
  assunzioniDal: number;
  assunzioniAl: number;
}

/** Valori di legge di un anno fiscale. Le regole di calcolo li ricevono e non ne contengono */
export interface ParametriFiscali {
  anno: AnnoFiscale;
  /**
   * Avviso per un anno con valori non definitivi, assente se i valori sono verificati. Un anno
   * provvisorio si può scegliere, ma non è mai l'anno predefinito
   */
  provvisorio?: string;
  irpef: readonly Scaglione[];
  /** Scaglioni dall'anno successivo, se quelli di `irpef` valgono solo per l'anno */
  irpefAnniSuccessivi?: readonly Scaglione[];
  detrazioniLavoro: ParametriDetrazioniLavoro;
  detrazioniFamiliari: ParametriDetrazioniFamiliari;
  detrazioneConiuge: ParametriDetrazioneConiuge;
  oneriDetraibili: ParametriOneriDetraibili;
  cuneoFiscale: ParametriCuneoFiscale;
  trattamentoIntegrativo: ParametriTrattamentoIntegrativo;
  contributiInps: ParametriContributiInps;
  gestioneSeparataBorse: ParametriGestioneSeparataBorse;
  lavoratriceMadre: ParametriLavoratriceMadre;
  /** Assente se l'anno non prevede l'esenzione */
  primoImpiego?: ParametriPrimoImpiego;
  /** Soglie di esenzione dei fringe benefit. Quella sotto i 31 anni manca se l'anno non la prevede */
  fringeBenefit: { sogliaSenzaFigli: number; sogliaConFigli: number; sogliaUnder31?: number };
  autoAziendale: ParametriAutoAziendale;
  /** Limiti giornalieri di esenzione dei buoni pasto */
  buoniPasto: { cartacei: number; elettronici: number };
  trasferta: ParametriTrasferta;
  /** Limite annuo di esenzione del rimborso affitto ai neoassunti */
  rimborsoAffittoNeoassunto: { limiteEsenzione: number };
  premioRisultato: ParametriPremioRisultato;
  componentiSostitutive: ParametriComponentiSostitutive;
  fondi: ParametriFondi;
  datore: ParametriDatore;
  tfr: ParametriTfr;
  addizionali: DatiAddizionali;
}
