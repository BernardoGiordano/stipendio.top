import { signal, WritableSignal } from '@angular/core';
import {
  apply,
  applyEach,
  applyWhen,
  FieldTree,
  form,
  max,
  min,
  minLength,
  required,
  schema,
  validate,
} from '@angular/forms/signals';
import {
  AnnoFiscale,
  AssegnazioneAutoAziendale,
  AscendenteACarico,
  AutoAziendale,
  BenefitNonTassati,
  BorsaDiStudio,
  CaricoRipartito,
  ConiugeACarico,
  DestinazioneTfr,
  DestinazioneTrasferta,
  FiglioACarico,
  FondoContrattualeId,
  FondoPensioneIntegrativo,
  FondoPersonalizzato,
  FringeBenefit,
  MotivoTempoDeterminato,
  InputCalcoloStipendio,
  LavoratriceMadre,
  ModalitaRimborso,
  OnereDetraibile,
  OpzioniDatore,
  OpzioniTfr,
  PremioRisultato,
  RegimeImpatriati,
  RimborsiTrasferta,
  RimborsoAffittoNeoassunto,
  TipoAlimentazioneAuto,
  TipoContratto,
  TipoEsoneroContributivo,
  TrattamentoFiscaleFondo,
  Trasferta,
  Trasfertista,
  VittoAlloggioACarico,
} from '../../../calculator/types';
import {
  elencoComuni,
  haAgevolazioneContribuenteDisabile,
} from '../../../calculator/addizionali/addizionali';
import {
  autoInRegimeCO2,
  conIndennitaTrasferta,
  regimeTrasfertista,
} from '../../../calculator/impl/stipendio';
import {
  ANNI_FISCALI_SUPPORTATI,
  annoFiscalePredefinito,
  isAnnoFiscaleSupportato,
} from '../../../calculator/calculator';
import { FondoPensionePresetId } from '../../../calculator/fondi/fondi';
import { PARAMETRI_PER_ANNO, parametriFiscali } from '../../../calculator/parametri/registro';
import type {
  ParametriComponentiSostitutive,
  ParametriFiscali,
} from '../../../calculator/parametri/types';
import { INFLAZIONE_ATTESA_DEFAULT } from '../../../calculator/tfr/tfr';

export interface AutoAziendaleFormModel {
  costoKmAci: number;
  tipoAlimentazione: TipoAlimentazioneAuto;
  mesiUtilizzo: number;
  trattenutaDipendente: number;
  assegnazione: AssegnazioneAutoAziendale;
  annoPrimaImmatricolazione: number;
  accessoriNonInclusi: boolean;
  emissioniCO2: number;
}

export interface FringeBenefitFormModel {
  enabled: boolean;
  buoniAcquisto: number;
  buoniCarburante: number;
  autoAziendaleEnabled: boolean;
  autoAziendale: AutoAziendaleFormModel;
  rimborsoUtenze: number;
  rimborsoAffitto: number;
  rimborsoInteressiMutuo: number;
  altri: number;
}

export interface TrasfertaFormModel {
  destinazione: DestinazioneTrasferta;
  giorni: number;
  /** Vuota (NaN) = pari al limite esente */
  indennitaGiornaliera: number;
  vittoAlloggioACarico: VittoAlloggioACarico;
}

export interface TrasfertistaFormModel {
  indennitaAnnua: number;
  speseAzienda: number;
}

export interface RimborsiTrasfertaFormModel {
  enabled: boolean;
  modalitaRimborso: ModalitaRimborso | 'nessuna';
  trasferte: TrasfertaFormModel[];
  trasfertista: TrasfertistaFormModel;
  rimborsoVitto: number;
  rimborsoAlloggio: number;
  rimborsoViaggio: number;
  rimborsoKm: number;
  rimborsoKmImponibile: number;
  pagamentiTracciabili: boolean;
}

export interface BenefitNonTassatiFormModel {
  enabled: boolean;
  previdenzaComplementare: number;
  assistenzaSanitaria: number;
  buoniPasto: number;
  giorniBuoniPasto: number;
  buoniPastoElettronici: boolean;
  abbonamentoTrasporto: number;
  serviziWelfare: number;
  altri: number;
}

export interface RimborsoAffittoNeoassuntoFormModel {
  enabled: boolean;
  importo: number;
  requisiti: boolean;
}

export interface FondoPensioneIntegrativoFormModel {
  enabled: boolean;
  /** Preset del fondo negoziale che ha riempito le percentuali, solo per il dettaglio */
  fondo: FondoPensionePresetId | 'personalizzato';
  contributoLavoratore: number;
  ralLavoratore: number;
  contributoDatoreLavoro: number;
  ralDatoreLavoro: number;
  contributoEbitemp: number;
  ralEbitemp: number;
  ripartizionePerMensilita: boolean;
}

export interface FondoPersonalizzatoFormModel {
  nome: string;
  /** Contributo annuo a carico del lavoratore (€) */
  contributoLavoratore: number;
  /** Contributo annuo a carico del datore (€) */
  contributoDatore: number;
  trattamento: TrattamentoFiscaleFondo;
  dirigente: boolean;
}

export interface OpzioniDatoreFormModel {
  enabled: boolean;
  /** Per mille */
  tassoInail: number;
  rinnoviTempoDeterminato: number;
  motivoTempoDeterminato: MotivoTempoDeterminato;
  esonero: TipoEsoneroContributivo | 'nessuno';
  /** Solo per l'esonero personalizzato */
  esoneroPercentuale: number;
  /** Solo per l'esonero personalizzato; 0 = senza tetto */
  esoneroTettoMensile: number;
  esoneroMesi: number;
  apprendistatoFinoA9Dipendenti: boolean;
  annoApprendistato: number;
}

export interface BorsaDiStudioFormModel {
  enabled: boolean;
  importoAnnuo: number;
}

export interface TfrFormModel {
  enabled: boolean;
  /** Anni interi di servizio previsti alla cessazione */
  anniServizio: number;
  destinazione: DestinazioneTfr;
  /** Inflazione FOI annua attesa, in percentuale */
  inflazioneAttesa: number;
}

export interface PremioRisultatoFormModel {
  enabled: boolean;
  /** Importo annuo lordo (€) */
  importo: number;
  coinvolgimentoParitetico: boolean;
  /** Quota convertita in benefit welfare (€) */
  quotaConvertitaWelfare: number;
  /** Quota versata alla previdenza complementare (€) */
  quotaConvertitaPrevidenza: number;
  /** Reddito di lavoro dipendente dell'anno precedente entro 80.000 € */
  redditoAnnoPrecedenteEntroLimite: boolean;
}

interface ComponentiSostitutiveFormModel {
  enabled: boolean;
  redditoAnnoPrecedente: number;
  incrementiCcnl: number;
  rinunciaIncrementiCcnl: boolean;
  maggiorazioniTurni: number;
  rinunciaMaggiorazioniTurni: boolean;
  mance: number;
  redditoCompartoMance: number;
  rinunciaMance: boolean;
  retribuzioneAgevolabileTurismo: number;
}

interface CaricoRegionaleFormModel {
  caricoRipartito: boolean;
  /** Vuoto (NaN) finché non si conosce l'imponibile degli altri dichiaranti */
  imponibileAltriDichiaranti: number;
}

interface AltroFamiliareDisabileFormModel extends CaricoRegionaleFormModel {
  enabled: boolean;
}

export interface ConiugeACaricoFormModel extends CaricoRegionaleFormModel {
  enabled: boolean;
  redditoAnnuo: number;
  percentualeCarico: number;
  mesiCarico: number;
  disabile: boolean;
  residenteEstero: boolean;
}

export interface FiglioACaricoFormModel extends CaricoRegionaleFormModel {
  eta: number;
  disabile: boolean;
  percentualeCarico: number;
  mesiCarico: number;
  residenteEstero: boolean;
}

export type OnereDetraibileFormModel = Required<OnereDetraibile>;

interface LavoratriceMadreFormModel extends Required<LavoratriceMadre> {
  enabled: boolean;
}

export interface AscendenteACaricoFormModel {
  redditoAnnuo: number;
  convivente: boolean;
  percentualeCarico: number;
  mesiCarico: number;
  residenteEstero: boolean;
}

export interface StipendioFormModel extends Record<FondoContrattualeId, boolean> {
  // Mandatory fields
  ral: number;
  mensilita: string;
  tipoContratto: TipoContratto;
  annoFiscale: string;
  regione: string;
  comune: string;

  // Optional simple fields
  retribuzioneVariabile: number;
  retribuzioneVariabileUtileTfr: number;
  giorniLavorati: number;
  ragguagliaMinimoDetrazioneLavoro: boolean;
  aziendaConCigs: boolean;
  iscrittoPost1996: boolean;
  altriRedditi: number;
  altriRedditiSogliaAddizionale: number | undefined;
  contribuenteDisabile: boolean;
  altreDetrazioni: number;
  rateDetrazioniFinoAl2021: number;
  haFigliACarico: boolean;
  under31: boolean;
  genitoreSolo: boolean;
  cittadinanzaUeSee: boolean;
  regimeImpatriati: RegimeImpatriati;
  regimeImpatriatiMinorenni: boolean;
  primoImpiegoStabile: boolean;
  altraCoperturaPensionistica: boolean;

  // Optional nested objects
  altriRapporti: Required<NonNullable<InputCalcoloStipendio['altriRapporti']>>;
  redditiSostitutivi: Required<NonNullable<InputCalcoloStipendio['redditiSostitutivi']>>;
  borsaDiStudio: BorsaDiStudioFormModel;
  premioRisultato: PremioRisultatoFormModel;
  componentiSostitutive: ComponentiSostitutiveFormModel;
  fondoPensioneIntegrativo: FondoPensioneIntegrativoFormModel;
  coniuge: ConiugeACaricoFormModel;
  altroFamiliareDisabile: AltroFamiliareDisabileFormModel;
  lavoratriceMadre: LavoratriceMadreFormModel;
  fringeBenefit: FringeBenefitFormModel;
  rimborsiTrasferta: RimborsiTrasfertaFormModel;
  benefitNonTassati: BenefitNonTassatiFormModel;
  rimborsoAffittoNeoassunto: RimborsoAffittoNeoassuntoFormModel;
  opzioniDatore: OpzioniDatoreFormModel;
  tfr: TfrFormModel;

  // Dynamic arrays
  figli: FiglioACaricoFormModel[];
  ascendenti: AscendenteACaricoFormModel[];
  fondiPersonalizzati: FondoPersonalizzatoFormModel[];
  oneriDetraibili: OnereDetraibileFormModel[];
}

function createDefaultAutoAziendale(): AutoAziendaleFormModel {
  return {
    costoKmAci: 0,
    tipoAlimentazione: 'altro',
    mesiUtilizzo: 12,
    trattenutaDipendente: 0,
    assegnazione: 'ordinaria',
    annoPrimaImmatricolazione: NaN,
    accessoriNonInclusi: false,
    emissioniCO2: NaN,
  };
}

function createDefaultFringeBenefit(): FringeBenefitFormModel {
  return {
    enabled: false,
    buoniAcquisto: 0,
    buoniCarburante: 0,
    autoAziendaleEnabled: false,
    autoAziendale: createDefaultAutoAziendale(),
    rimborsoUtenze: 0,
    rimborsoAffitto: 0,
    rimborsoInteressiMutuo: 0,
    altri: 0,
  };
}

export function createDefaultTrasferta(): TrasfertaFormModel {
  return {
    destinazione: 'italia',
    giorni: 0,
    indennitaGiornaliera: NaN,
    vittoAlloggioACarico: 'nessuno',
  };
}

function createDefaultRimborsiTrasferta(): RimborsiTrasfertaFormModel {
  return {
    enabled: false,
    modalitaRimborso: 'nessuna',
    trasferte: [createDefaultTrasferta()],
    trasfertista: { indennitaAnnua: 0, speseAzienda: 0 },
    rimborsoVitto: 0,
    rimborsoAlloggio: 0,
    rimborsoViaggio: 0,
    rimborsoKm: 0,
    rimborsoKmImponibile: 0,
    pagamentiTracciabili: true,
  };
}

function createDefaultBenefitNonTassati(): BenefitNonTassatiFormModel {
  return {
    enabled: false,
    previdenzaComplementare: 0,
    assistenzaSanitaria: 0,
    buoniPasto: 0,
    giorniBuoniPasto: 220,
    buoniPastoElettronici: true,
    abbonamentoTrasporto: 0,
    serviziWelfare: 0,
    altri: 0,
  };
}

function createDefaultRimborsoAffittoNeoassunto(): RimborsoAffittoNeoassuntoFormModel {
  return {
    enabled: false,
    importo: 0,
    requisiti: false,
  };
}

function createDefaultFondoPensioneIntegrativo(): FondoPensioneIntegrativoFormModel {
  return {
    enabled: false,
    fondo: 'personalizzato',
    contributoLavoratore: 0,
    ralLavoratore: 0,
    contributoDatoreLavoro: 0,
    ralDatoreLavoro: 0,
    contributoEbitemp: 0,
    ralEbitemp: 0,
    ripartizionePerMensilita: false,
  };
}

function createDefaultOpzioniDatore(): OpzioniDatoreFormModel {
  return {
    enabled: false,
    tassoInail: 0,
    rinnoviTempoDeterminato: 0,
    motivoTempoDeterminato: 'ordinario',
    esonero: 'nessuno',
    esoneroPercentuale: 100,
    esoneroTettoMensile: 0,
    esoneroMesi: 12,
    apprendistatoFinoA9Dipendenti: false,
    annoApprendistato: 1,
  };
}

function createDefaultBorsaDiStudio(): BorsaDiStudioFormModel {
  return {
    enabled: false,
    importoAnnuo: 0,
  };
}

function createDefaultTfr(): TfrFormModel {
  return {
    enabled: false,
    anniServizio: 1,
    destinazione: 'azienda',
    inflazioneAttesa: INFLAZIONE_ATTESA_DEFAULT,
  };
}

function createDefaultPremioRisultato(): PremioRisultatoFormModel {
  return {
    enabled: false,
    importo: 0,
    coinvolgimentoParitetico: false,
    quotaConvertitaWelfare: 0,
    quotaConvertitaPrevidenza: 0,
    redditoAnnoPrecedenteEntroLimite: true,
  };
}

const CARICO_REGIONALE_DEFAULT: CaricoRegionaleFormModel = {
  caricoRipartito: false,
  imponibileAltriDichiaranti: NaN,
};

function createDefaultConiuge(): ConiugeACaricoFormModel {
  return {
    ...CARICO_REGIONALE_DEFAULT,
    enabled: false,
    redditoAnnuo: 0,
    percentualeCarico: 100,
    mesiCarico: 12,
    disabile: false,
    residenteEstero: false,
  };
}

export function createDefaultFiglio(): FiglioACaricoFormModel {
  return {
    ...CARICO_REGIONALE_DEFAULT,
    eta: 0,
    disabile: false,
    percentualeCarico: 100,
    mesiCarico: 12,
    residenteEstero: false,
  };
}

export function createDefaultAscendente(): AscendenteACaricoFormModel {
  return {
    redditoAnnuo: 0,
    convivente: true,
    percentualeCarico: 100,
    mesiCarico: 12,
    residenteEstero: false,
  };
}

export function createDefaultFondoPersonalizzato(): FondoPersonalizzatoFormModel {
  return {
    nome: '',
    contributoLavoratore: 0,
    contributoDatore: 0,
    trattamento: 'assistenzaSanitaria',
    dirigente: false,
  };
}

export function createDefaultOnere(): OnereDetraibileFormModel {
  return { tipo: 'art15', spesa: 0, aliquota: 0 };
}

const annoPredefinito = annoFiscalePredefinito(new Date().getFullYear());

/** RAL shown on first load, so the page opens on a result instead of an empty form */
export const RAL_ESEMPIO = 35000;

export function createDefaultFormModel(): StipendioFormModel {
  return {
    ral: 0,
    mensilita: '13',
    tipoContratto: 'indeterminato',
    annoFiscale: String(annoPredefinito),
    regione: 'AB',
    comune: 'DEFAULT',
    retribuzioneVariabile: 0,
    retribuzioneVariabileUtileTfr: 0,
    giorniLavorati: 365,
    ragguagliaMinimoDetrazioneLavoro: false,
    aziendaConCigs: false,
    iscrittoPost1996: true,
    altriRedditi: 0,
    altriRapporti: { redditoImponibile: 0, giorniAggiuntivi: 0, aTempoDeterminato: false },
    altriRedditiSogliaAddizionale: undefined,
    redditiSostitutivi: { cedolareSecca: 0, regimeForfettario: 0, mance: 0 },
    contribuenteDisabile: false,
    altreDetrazioni: 0,
    rateDetrazioniFinoAl2021: 0,
    oneriDetraibili: [],
    haFigliACarico: false,
    under31: false,
    genitoreSolo: false,
    cittadinanzaUeSee: true,
    ...(Object.fromEntries(
      PARAMETRI_PER_ANNO.flatMap(({ fondi }) => fondi.contrattuali).map((fondo) => [
        fondo.id,
        false,
      ]),
    ) as Record<FondoContrattualeId, boolean>),
    regimeImpatriati: 'nessuno',
    regimeImpatriatiMinorenni: false,
    primoImpiegoStabile: false,
    altraCoperturaPensionistica: false,
    borsaDiStudio: createDefaultBorsaDiStudio(),
    premioRisultato: createDefaultPremioRisultato(),
    componentiSostitutive: {
      enabled: false,
      redditoAnnoPrecedente: NaN,
      incrementiCcnl: 0,
      rinunciaIncrementiCcnl: false,
      maggiorazioniTurni: 0,
      rinunciaMaggiorazioniTurni: false,
      mance: 0,
      redditoCompartoMance: NaN,
      rinunciaMance: false,
      retribuzioneAgevolabileTurismo: 0,
    },
    fondoPensioneIntegrativo: createDefaultFondoPensioneIntegrativo(),
    coniuge: createDefaultConiuge(),
    altroFamiliareDisabile: { ...CARICO_REGIONALE_DEFAULT, enabled: false },
    lavoratriceMadre: {
      enabled: false,
      numeroFigli: 0,
      etaFiglioPiuPiccolo: 0,
      mesiSpettanti: 12,
      altriRedditiLavoro: 0,
    },
    fringeBenefit: createDefaultFringeBenefit(),
    rimborsiTrasferta: createDefaultRimborsiTrasferta(),
    benefitNonTassati: createDefaultBenefitNonTassati(),
    rimborsoAffittoNeoassunto: createDefaultRimborsoAffittoNeoassunto(),
    opzioniDatore: createDefaultOpzioniDatore(),
    tfr: createDefaultTfr(),
    figli: [],
    ascendenti: [],
    fondiPersonalizzati: [],
  };
}

// ============================================================================
// Validation Schemas
// ============================================================================

const autoAziendaleSchema = schema<AutoAziendaleFormModel>((path) => {
  min(path.costoKmAci, 0, { message: 'Valore non valido' });
  min(path.mesiUtilizzo, 1, { message: 'Minimo 1 mese' });
  max(path.mesiUtilizzo, 12, { message: 'Massimo 12 mesi' });
  min(path.trattenutaDipendente, 0, { message: 'Valore non valido' });

  applyWhen(
    path.emissioniCO2,
    ({ valueOf }) => autoInRegimeCO2(valueOf(path.assegnazione)),
    (co2) => {
      required(co2, { message: 'Inserisci le emissioni di CO₂' });
      min(co2, 0, { message: 'Valore non valido' });
    },
  );
});

const fringeBenefitSchema = schema<FringeBenefitFormModel>((path) => {
  min(path.buoniAcquisto, 0, { message: 'Valore non valido' });
  min(path.buoniCarburante, 0, { message: 'Valore non valido' });
  min(path.rimborsoUtenze, 0, { message: 'Valore non valido' });
  min(path.rimborsoAffitto, 0, { message: 'Valore non valido' });
  min(path.rimborsoInteressiMutuo, 0, { message: 'Valore non valido' });
  min(path.altri, 0, { message: 'Valore non valido' });

  applyWhen(
    path.autoAziendale,
    ({ valueOf }) => valueOf(path.enabled) && valueOf(path.autoAziendaleEnabled),
    autoAziendaleSchema,
  );
});

const trasfertaSchema = schema<TrasfertaFormModel>((path) => {
  min(path.giorni, 0, { message: 'Valore tra 0 e 365' });
  max(path.giorni, 365, { message: 'Valore tra 0 e 365' });
  min(path.indennitaGiornaliera, 0, { message: 'Valore non valido' });
});

const rimborsiTrasfertaSchema = schema<RimborsiTrasfertaFormModel>((path) => {
  // The rows are hidden with the other methods, so they must not invalidate the form
  applyWhen(
    path.trasferte,
    ({ valueOf }) => conIndennitaTrasferta(valueOf(path.modalitaRimborso)),
    (trasferte) => applyEach(trasferte, trasfertaSchema),
  );
  applyWhen(
    path.trasfertista,
    ({ valueOf }) => regimeTrasfertista(valueOf(path.modalitaRimborso)),
    (trasfertista) => {
      min(trasfertista.indennitaAnnua, 0, { message: 'Valore non valido' });
      min(trasfertista.speseAzienda, 0, { message: 'Valore non valido' });
    },
  );

  min(path.rimborsoVitto, 0, { message: 'Valore non valido' });
  min(path.rimborsoAlloggio, 0, { message: 'Valore non valido' });
  min(path.rimborsoViaggio, 0, { message: 'Valore non valido' });
  min(path.rimborsoKm, 0, { message: 'Valore non valido' });
  min(path.rimborsoKmImponibile, 0, { message: 'Valore non valido' });
});

const rimborsoAffittoNeoassuntoSchema = schema<RimborsoAffittoNeoassuntoFormModel>((path) => {
  min(path.importo, 0, { message: 'Valore non valido' });
});

const benefitNonTassatiSchema = schema<BenefitNonTassatiFormModel>((path) => {
  min(path.previdenzaComplementare, 0, { message: 'Valore non valido' });
  min(path.assistenzaSanitaria, 0, { message: 'Valore non valido' });
  min(path.buoniPasto, 0, { message: 'Valore non valido' });
  validate(path.giorniBuoniPasto, ({ value, valueOf }) => {
    const benefit = valueOf(path);
    if (!benefit.enabled || benefit.buoniPasto <= 0) return null;
    const v = value();
    if (!Number.isInteger(v) || v < 1 || v > 365) {
      return { kind: 'range', message: 'Valore intero tra 1 e 365' };
    }
    return null;
  });
  min(path.abbonamentoTrasporto, 0, { message: 'Valore non valido' });
  min(path.serviziWelfare, 0, { message: 'Valore non valido' });
  min(path.altri, 0, { message: 'Valore non valido' });
});

const fondoPensioneIntegrativoSchema = schema<FondoPensioneIntegrativoFormModel>((path) => {
  min(path.contributoLavoratore, 0, { message: 'La percentuale non può essere negativa' });
  max(path.contributoLavoratore, 100, { message: 'La percentuale non può superare 100%' });
  min(path.ralLavoratore, 0, { message: 'La RAL non può essere negativa' });
  min(path.contributoDatoreLavoro, 0, { message: 'La percentuale non può essere negativa' });
  max(path.contributoDatoreLavoro, 100, { message: 'La percentuale non può superare 100%' });
  min(path.ralDatoreLavoro, 0, { message: 'La RAL non può essere negativa' });
  min(path.contributoEbitemp, 0, { message: 'La percentuale non può essere negativa' });
  max(path.contributoEbitemp, 100, { message: 'La percentuale non può superare 100%' });
  min(path.ralEbitemp, 0, { message: 'La RAL non può essere negativa' });
});

const borsaDiStudioSchema = schema<BorsaDiStudioFormModel>((path) => {
  min(path.importoAnnuo, 0, { message: "L'importo non può essere negativo" });
});

const tfrSchema = schema<TfrFormModel>((path) => {
  validate(path.anniServizio, ({ value, valueOf }) => {
    if (!valueOf(path).enabled) return null;
    const v = value();
    if (!Number.isInteger(v) || v < 1 || v > 50) {
      return { kind: 'range', message: 'Anni interi tra 1 e 50' };
    }
    return null;
  });
  min(path.inflazioneAttesa, 0, { message: 'Valore tra 0 e 30' });
  max(path.inflazioneAttesa, 30, { message: 'Valore tra 0 e 30' });
});

const premioRisultatoSchema = schema<PremioRisultatoFormModel>((path) => {
  min(path.importo, 0, { message: "L'importo non può essere negativo" });
  min(path.quotaConvertitaWelfare, 0, { message: 'Valore non valido' });
  min(path.quotaConvertitaPrevidenza, 0, { message: 'Valore non valido' });

  // Le conversioni non possono superare il premio
  validate(path.quotaConvertitaWelfare, ({ valueOf }) => erroreConversioni(valueOf(path)));
  validate(path.quotaConvertitaPrevidenza, ({ valueOf }) => erroreConversioni(valueOf(path)));
});

function erroreConversioni(premio: PremioRisultatoFormModel) {
  if (!premio.enabled) return null;
  if (premio.quotaConvertitaWelfare + premio.quotaConvertitaPrevidenza > premio.importo) {
    return { kind: 'max', message: 'Le quote convertite superano il premio' };
  }
  return null;
}

function validaMesi({ value }: { value: () => number }) {
  const v = value();
  if (!Number.isInteger(v) || v < 0 || v > 12) {
    return { kind: 'range', message: 'Valore intero tra 0 e 12' };
  }
  return null;
}

const opzioniDatoreSchema = schema<OpzioniDatoreFormModel>((path) => {
  min(path.tassoInail, 0, { message: 'Valore tra 0 e 200 ‰' });
  max(path.tassoInail, 200, { message: 'Valore tra 0 e 200 ‰' });
  validate(path.rinnoviTempoDeterminato, ({ value }) => {
    const v = value();
    if (!Number.isInteger(v) || v < 0) {
      return { kind: 'min', message: 'Valore intero non negativo' };
    }
    return null;
  });
  min(path.esoneroPercentuale, 0, { message: 'La percentuale deve essere tra 0 e 100' });
  max(path.esoneroPercentuale, 100, { message: 'La percentuale deve essere tra 0 e 100' });
  min(path.esoneroTettoMensile, 0, { message: 'Valore non valido' });
  validate(path.esoneroMesi, validaMesi);
});

const coniugeSchema = schema<ConiugeACaricoFormModel>((path) => {
  validate(path.redditoAnnuo, ({ value, valueOf }) => {
    if (valueOf(path).enabled && value() < 0) {
      return { kind: 'min', message: 'Reddito annuo non valido' };
    }
    return null;
  });

  min(path.percentualeCarico, 0, { message: 'La percentuale deve essere tra 0 e 100' });
  max(path.percentualeCarico, 100, { message: 'La percentuale deve essere tra 0 e 100' });
  validate(path.mesiCarico, validaMesi);
});

const figlioSchema = schema<FiglioACaricoFormModel>((path) => {
  min(path.eta, 0, { message: 'Età non valida' });

  min(path.percentualeCarico, 0, { message: 'La percentuale deve essere tra 0 e 100' });
  max(path.percentualeCarico, 100, { message: 'La percentuale deve essere tra 0 e 100' });
  validate(path.mesiCarico, validaMesi);
});

const onereSchema = schema<OnereDetraibileFormModel>((path) => {
  min(path.spesa, 0, { message: 'Valore non valido' });
  validate(path.aliquota, ({ value, valueOf }) => {
    if (valueOf(path.tipo) === 'altri' && valueOf(path.spesa) > 0) {
      const aliquota = value();
      if (!(aliquota > 0 && aliquota <= 110)) {
        return { kind: 'range', message: 'Inserisci una percentuale maggiore di 0 e fino a 110' };
      }
    }
    return null;
  });
});

export interface OpzioneAnnoFiscale {
  value: string;
  label: string;
  disabled: boolean;
}

/** Whether a form value names a year the calculator registry covers */
export function annoFiscaleSupportato(annoFiscale: string): boolean {
  return isAnnoFiscaleSupportato(Number(annoFiscale));
}

/**
 * The years both forms offer, from the calculator registry, with the provisional ones marked.
 * An unsupported year from a shared link or saved form stays visible as a disabled option, so
 * the select shows it.
 */
export function opzioniAnnoFiscale(annoFiscale: string): OpzioneAnnoFiscale[] {
  const supportati = ANNI_FISCALI_SUPPORTATI.map((anno) => ({
    value: String(anno),
    label: parametriFiscali(anno)?.provvisorio ? `${anno} (provvisorio)` : String(anno),
    disabled: false,
  }));
  return annoFiscaleSupportato(annoFiscale)
    ? supportati
    : [
        {
          value: annoFiscale,
          label: annoFiscale.trim() ? `${annoFiscale} (non supportato)` : 'Nessun anno',
          disabled: true,
        },
        ...supportati,
      ];
}

function messaggioAnnoNonSupportato(annoFiscale: string): string {
  const anni = ANNI_FISCALI_SUPPORTATI.join(', ');
  return annoFiscale.trim()
    ? `Il calcolo per il ${annoFiscale} non è disponibile. Anni supportati: ${anni}.`
    : `Seleziona un anno fiscale. Anni supportati: ${anni}.`;
}

/**
 * I parametri che il modulo mostra per l'anno scelto. Con un anno non supportato il calcolo è
 * bloccato, e testi ed elenchi usano l'anno predefinito.
 */
export function parametriModulo(annoFiscale: string): ParametriFiscali {
  return (
    parametriFiscali(Number(annoFiscale)) ??
    parametriFiscali(annoPredefinito) ??
    PARAMETRI_PER_ANNO[0]
  );
}

/** Azzera le scelte che l'anno del modulo non prevede, così nessun campo resta senza opzione */
export function adattaAllAnno(model: StipendioFormModel): StipendioFormModel {
  const { addizionali, datore, fondi } = parametriModulo(model.annoFiscale);
  const { fondoPensioneIntegrativo: pensione, opzioniDatore } = model;
  const haComune = elencoComuni(addizionali, model.regione).some(
    ({ codice }) => codice === model.comune,
  );
  const haPreset =
    pensione.fondo === 'personalizzato' ||
    fondi.presetPensione.some(({ id }) => id === pensione.fondo);
  const haEsonero =
    opzioniDatore.esonero === 'nessuno' ||
    opzioniDatore.esonero === 'personalizzato' ||
    datore.esoneri.some(({ id }) => id === opzioniDatore.esonero);

  return {
    ...model,
    comune: haComune ? model.comune : 'DEFAULT',
    fondoPensioneIntegrativo: haPreset ? pensione : { ...pensione, fondo: 'personalizzato' },
    opzioniDatore: haEsonero ? opzioniDatore : { ...opzioniDatore, esonero: 'nessuno' },
  };
}

/** Regimi sostitutivi previsti nell'anno, nessuno se l'anno non è supportato */
export function regoleComponentiSostitutive(annoFiscale: string): ParametriComponentiSostitutive {
  return parametriFiscali(Number(annoFiscale))?.componentiSostitutive ?? {};
}

export function mostraAgevolazioniMadri(annoFiscale: string): boolean {
  const madri = parametriFiscali(Number(annoFiscale))?.lavoratriceMadre;
  return madri !== undefined && (madri.esoneroTreFigli || madri.bonusMensile !== undefined);
}

/** L'anno prevede l'esenzione, il contratto è stabile e nessun regime per il rientro la esclude */
export function mostraPrimoImpiego(model: StipendioFormModel): boolean {
  return (
    parametriFiscali(Number(model.annoFiscale))?.primoImpiego !== undefined &&
    (model.tipoContratto === 'indeterminato' || model.tipoContratto === 'apprendistato') &&
    model.regimeImpatriati === 'nessuno'
  );
}

const ascendenteSchema = schema<AscendenteACaricoFormModel>((path) => {
  min(path.redditoAnnuo, 0, { message: 'Valore non valido' });
  min(path.percentualeCarico, 0, { message: 'La percentuale deve essere tra 0 e 100' });
  max(path.percentualeCarico, 100, { message: 'La percentuale deve essere tra 0 e 100' });
  validate(path.mesiCarico, validaMesi);
});

const fondoPersonalizzatoSchema = schema<FondoPersonalizzatoFormModel>((path) => {
  min(path.contributoLavoratore, 0, { message: 'Valore non valido' });
  min(path.contributoDatore, 0, { message: 'Valore non valido' });
});

export const stipendioFormSchema = schema<StipendioFormModel>((path) => {
  // Mandatory fields
  validate(path.ral, ({ value }) => {
    const v = value();
    if (v == null || Number.isNaN(v) || v <= 0) {
      return { kind: 'required', message: 'RAL obbligatoria' };
    }
    return null;
  });

  validate(path.mensilita, ({ value }) => {
    const v = Number(value());
    if (v < 12) return { kind: 'min', message: 'Minimo 12 mensilità' };
    if (v > 15) return { kind: 'max', message: 'Massimo 15 mensilità' };
    return null;
  });

  validate(path.annoFiscale, ({ value }) =>
    annoFiscaleSupportato(value())
      ? null
      : { kind: 'annoFiscale', message: messaggioAnnoNonSupportato(value()) },
  );

  required(path.regione, { message: 'Regione obbligatoria' });
  minLength(path.regione, 2, { message: 'Codice regione non valido' });

  // Optional fields with range validation
  applyWhen(
    path.retribuzioneVariabile,
    ({ valueOf }) => valueOf(path.tipoContratto) !== 'borsaDiStudio',
    (variabile) => min(variabile, 0, { message: "L'importo non può essere negativo" }),
  );
  applyWhen(
    path.retribuzioneVariabileUtileTfr,
    ({ valueOf }) =>
      valueOf(path.tipoContratto) !== 'borsaDiStudio' && valueOf(path.retribuzioneVariabile) > 0,
    (quota) => {
      min(quota, 0, { message: "L'importo non può essere negativo" });
      max(quota, ({ valueOf }) => valueOf(path.retribuzioneVariabile), {
        message: 'La quota supera la retribuzione variabile',
      });
    },
  );
  validate(path.giorniLavorati, ({ value }) => {
    const v = value();
    if (v !== 0 && (v < 1 || v > 365)) {
      return { kind: 'range', message: 'Giorni lavorati tra 1 e 365' };
    }
    return null;
  });

  min(path.altriRedditi, 0, { message: 'Valore non valido' });
  applyWhen(
    path.altriRapporti.redditoImponibile,
    ({ valueOf }) => valueOf(path.tipoContratto) !== 'borsaDiStudio',
    (reddito) => min(reddito, 0, { message: 'Valore non valido' }),
  );
  applyWhen(
    path.altriRapporti.giorniAggiuntivi,
    ({ valueOf }) =>
      valueOf(path.tipoContratto) !== 'borsaDiStudio' &&
      valueOf(path.altriRapporti.redditoImponibile) > 0,
    (giorni) => {
      min(giorni, 0, { message: 'Valore non valido' });
      max(giorni, ({ valueOf }) => 365 - (valueOf(path.giorniLavorati) || 365), {
        message: 'Il totale dei giorni supera 365',
      });
      validate(giorni, ({ value }) => {
        const v = value();
        return v && !Number.isInteger(v)
          ? { kind: 'integer', message: 'Inserisci un numero intero di giorni' }
          : null;
      });
    },
  );
  const redditoPrecedente = path.altriRedditiSogliaAddizionale;
  if (redditoPrecedente) min(redditoPrecedente, 0, { message: 'Valore non valido' });
  min(path.redditiSostitutivi.cedolareSecca, 0, { message: 'Valore non valido' });
  min(path.redditiSostitutivi.regimeForfettario, 0, { message: 'Valore non valido' });
  min(path.redditiSostitutivi.mance, 0, { message: 'Valore non valido' });
  min(path.altreDetrazioni, 0, { message: 'Valore non valido' });
  min(path.rateDetrazioniFinoAl2021, 0, { message: 'Valore non valido' });

  // Nested objects
  apply(path.borsaDiStudio, borsaDiStudioSchema);
  apply(path.premioRisultato, premioRisultatoSchema);
  applyWhen(
    path.componentiSostitutive,
    ({ valueOf }) =>
      valueOf(path.componentiSostitutive.enabled) &&
      valueOf(path.tipoContratto) !== 'borsaDiStudio',
    (componenti) => {
      const messaggio = { message: "L'importo non può essere negativo" };
      min(componenti.redditoAnnoPrecedente, 0, messaggio);
      min(componenti.maggiorazioniTurni, 0, messaggio);
      min(componenti.mance, 0, messaggio);
      applyWhen(
        componenti.incrementiCcnl,
        ({ valueOf }) =>
          Boolean(regoleComponentiSostitutive(valueOf(path.annoFiscale)).incrementiCcnl),
        (incrementi) => {
          min(incrementi, 0, messaggio);
          max(incrementi, ({ valueOf }) => valueOf(path.ral), {
            message: 'Gli incrementi sono già compresi nella RAL',
          });
        },
      );
      applyWhen(
        componenti.retribuzioneAgevolabileTurismo,
        ({ valueOf }) => Boolean(regoleComponentiSostitutive(valueOf(path.annoFiscale)).turismo),
        (turismo) => {
          min(turismo, 0, messaggio);
          max(
            turismo,
            ({ valueOf }) => valueOf(path.ral) + (valueOf(path.retribuzioneVariabile) || 0),
            {
              message: 'La retribuzione agevolabile è già compresa nel lordo',
            },
          );
        },
      );
      applyWhen(
        componenti.redditoCompartoMance,
        ({ valueOf }) =>
          valueOf(componenti.mance) > 0 &&
          !valueOf(componenti.rinunciaMance) &&
          valueOf(componenti.redditoAnnoPrecedente) <=
            (regoleComponentiSostitutive(valueOf(path.annoFiscale)).mance?.sogliaReddito ?? -1),
        (reddito) => {
          required(reddito, { message: 'Inserisci il reddito nel comparto, mance incluse' });
          min(reddito, ({ valueOf }) => valueOf(componenti.mance), {
            message: 'Il reddito deve comprendere le mance',
          });
        },
      );
    },
  );
  apply(path.fondoPensioneIntegrativo, fondoPensioneIntegrativoSchema);
  apply(path.coniuge, coniugeSchema);
  applyWhen(
    path.lavoratriceMadre,
    ({ valueOf }) =>
      valueOf(path.lavoratriceMadre.enabled) &&
      valueOf(path.tipoContratto) !== 'borsaDiStudio' &&
      mostraAgevolazioniMadri(valueOf(path.annoFiscale)),
    (madre) => {
      validate(madre.numeroFigli, ({ value }) =>
        Number.isInteger(value()) && value() >= 0
          ? null
          : { kind: 'range', message: 'Inserisci un numero intero di figli' },
      );
      validate(madre.etaFiglioPiuPiccolo, ({ value }) =>
        Number.isInteger(value()) && value() >= 0
          ? null
          : { kind: 'range', message: 'Inserisci un’età in anni compiuti' },
      );
      validate(madre.mesiSpettanti, ({ value }) =>
        Number.isInteger(value()) && value() >= 1 && value() <= 12
          ? null
          : { kind: 'range', message: 'Valore intero tra 1 e 12' },
      );
      min(madre.altriRedditiLavoro, 0, { message: 'Valore non valido' });
    },
  );
  apply(path.fringeBenefit, fringeBenefitSchema);
  validate(path.fringeBenefit.autoAziendale.annoPrimaImmatricolazione, ({ value, valueOf }) => {
    const { enabled, autoAziendaleEnabled, autoAziendale } = valueOf(path.fringeBenefit);
    const { assegnazione } = autoAziendale;
    const anno = value();
    if (
      !enabled ||
      !autoAziendaleEnabled ||
      assegnazione === 'contrattoEntroGiugno2020' ||
      Number.isNaN(anno)
    ) {
      return null;
    }
    const ultimoAnno = {
      daLuglio2020Al2024: 2024,
      nel2025ConOrdineEntro2024: 2025,
      ordinaria: Number(valueOf(path.annoFiscale)),
    }[assegnazione];
    if (!Number.isInteger(anno) || anno < 1 || anno > ultimoAnno) {
      return { kind: 'range', message: `Inserisci un anno intero fino al ${ultimoAnno}` };
    }
    return null;
  });
  apply(path.rimborsiTrasferta, rimborsiTrasfertaSchema);
  apply(path.benefitNonTassati, benefitNonTassatiSchema);
  apply(path.rimborsoAffittoNeoassunto, rimborsoAffittoNeoassuntoSchema);
  apply(path.opzioniDatore, opzioniDatoreSchema);
  apply(path.tfr, tfrSchema);

  // Arrays
  applyEach(path.figli, figlioSchema);
  applyEach(path.ascendenti, ascendenteSchema);
  applyEach(path.fondiPersonalizzati, fondoPersonalizzatoSchema);
  applyEach(path.oneriDetraibili, onereSchema);
});

// ============================================================================
// Form Creation
// ============================================================================

export type StipendioFieldTree = FieldTree<StipendioFormModel>;

export function createStipendioForm(
  modelSignal: WritableSignal<StipendioFormModel> = signal(createDefaultFormModel()),
): StipendioFieldTree {
  return form(modelSignal, stipendioFormSchema);
}

// ============================================================================
// Conversion to Domain Model
// ============================================================================

function toAutoAziendale(model: AutoAziendaleFormModel): AutoAziendale | undefined {
  if (!(model.costoKmAci > 0)) return undefined;

  const applicaCorrettivo = model.assegnazione !== 'contrattoEntroGiugno2020';
  return {
    costoKmAci: model.costoKmAci,
    tipoAlimentazione: model.tipoAlimentazione,
    assegnazione: model.assegnazione,
    ...(Number.isFinite(model.mesiUtilizzo) &&
      model.mesiUtilizzo !== 12 && {
        mesiUtilizzo: model.mesiUtilizzo,
      }),
    ...(model.trattenutaDipendente > 0 && {
      trattenutaDipendente: model.trattenutaDipendente,
    }),
    ...(applicaCorrettivo &&
      Number.isFinite(model.annoPrimaImmatricolazione) && {
        annoPrimaImmatricolazione: model.annoPrimaImmatricolazione,
      }),
    ...(applicaCorrettivo && model.accessoriNonInclusi && { accessoriNonInclusi: true }),
    ...(autoInRegimeCO2(model.assegnazione) &&
      Number.isFinite(model.emissioniCO2) && {
        emissioniCO2: model.emissioniCO2,
      }),
  };
}

function toFringeBenefit(model: FringeBenefitFormModel): FringeBenefit | undefined {
  if (!model.enabled) return undefined;

  const result: FringeBenefit = {};

  if (model.buoniAcquisto > 0) result.buoniAcquisto = model.buoniAcquisto;
  if (model.buoniCarburante > 0) result.buoniCarburante = model.buoniCarburante;
  if (model.autoAziendaleEnabled) {
    const auto = toAutoAziendale(model.autoAziendale);
    if (auto) result.autoAziendale = auto;
  }
  if (model.rimborsoUtenze > 0) result.rimborsoUtenze = model.rimborsoUtenze;
  if (model.rimborsoAffitto > 0) result.rimborsoAffitto = model.rimborsoAffitto;
  if (model.rimborsoInteressiMutuo > 0)
    result.rimborsoInteressiMutuo = model.rimborsoInteressiMutuo;
  if (model.altri > 0) result.altri = model.altri;

  return Object.keys(result).length > 0 ? result : undefined;
}

function toTrasferta(model: TrasfertaFormModel): Trasferta {
  return {
    destinazione: model.destinazione,
    giorni: model.giorni,
    ...(Number.isFinite(model.indennitaGiornaliera) && {
      indennitaGiornaliera: model.indennitaGiornaliera,
    }),
    ...(model.vittoAlloggioACarico !== 'nessuno' && {
      vittoAlloggioACarico: model.vittoAlloggioACarico,
    }),
  };
}

function toTrasfertista(model: TrasfertistaFormModel): Trasfertista | undefined {
  const result: Trasfertista = {};
  if (model.indennitaAnnua > 0) result.indennitaAnnua = model.indennitaAnnua;
  if (model.speseAzienda > 0) result.speseAzienda = model.speseAzienda;
  return Object.keys(result).length > 0 ? result : undefined;
}

function toRimborsiTrasferta(model: RimborsiTrasfertaFormModel): RimborsiTrasferta | undefined {
  if (!model.enabled) return undefined;

  const result: RimborsiTrasferta = {};

  if (model.modalitaRimborso !== 'nessuna') result.modalitaRimborso = model.modalitaRimborso;
  const trasferte = model.trasferte.filter((t) => t.giorni > 0).map(toTrasferta);
  if (trasferte.length > 0) result.trasferte = trasferte;
  const trasfertista = toTrasfertista(model.trasfertista);
  if (trasfertista) result.trasfertista = trasfertista;
  if (model.rimborsoVitto > 0) result.rimborsoVitto = model.rimborsoVitto;
  if (model.rimborsoAlloggio > 0) result.rimborsoAlloggio = model.rimborsoAlloggio;
  if (model.rimborsoViaggio > 0) result.rimborsoViaggio = model.rimborsoViaggio;
  if (model.rimborsoKm > 0) result.rimborsoKm = model.rimborsoKm;
  if (model.rimborsoKmImponibile > 0) result.rimborsoKmImponibile = model.rimborsoKmImponibile;
  if (!model.pagamentiTracciabili) result.pagamentiTracciabili = false;

  return Object.keys(result).length > 0 ? result : undefined;
}

function toBenefitNonTassati(model: BenefitNonTassatiFormModel): BenefitNonTassati | undefined {
  if (!model.enabled) return undefined;

  const result: BenefitNonTassati = {};

  if (model.previdenzaComplementare > 0)
    result.previdenzaComplementare = model.previdenzaComplementare;
  if (model.assistenzaSanitaria > 0) result.assistenzaSanitaria = model.assistenzaSanitaria;
  if (model.buoniPasto > 0) {
    result.buoniPasto = model.buoniPasto;
    result.giorniBuoniPasto = model.giorniBuoniPasto;
    result.buoniPastoElettronici = model.buoniPastoElettronici;
  }
  if (model.abbonamentoTrasporto > 0) result.abbonamentoTrasporto = model.abbonamentoTrasporto;
  if (model.serviziWelfare > 0) result.serviziWelfare = model.serviziWelfare;
  if (model.altri > 0) result.altri = model.altri;

  return Object.keys(result).length > 0 ? result : undefined;
}

function toRimborsoAffittoNeoassunto(
  model: RimborsoAffittoNeoassuntoFormModel,
): RimborsoAffittoNeoassunto | undefined {
  if (!model.enabled || model.importo <= 0) return undefined;

  return { importo: model.importo, requisiti: model.requisiti };
}

function toFondoPensioneIntegrativo(
  model: FondoPensioneIntegrativoFormModel,
  presetPensione: ParametriFiscali['fondi']['presetPensione'],
): FondoPensioneIntegrativo | undefined {
  if (!model.enabled || model.contributoLavoratore <= 0) return undefined;

  const preset = presetPensione.find((p) => p.id === model.fondo);
  return {
    ...(preset && { nome: preset.nome }),
    contributoLavoratore: model.contributoLavoratore,
    ralLavoratore: model.ralLavoratore,
    ...(model.contributoDatoreLavoro > 0 && {
      contributoDatoreLavoro: model.contributoDatoreLavoro,
      ralDatoreLavoro: model.ralDatoreLavoro,
    }),
    ...(model.contributoEbitemp > 0 && {
      contributoEbitemp: model.contributoEbitemp,
      ralEbitemp: model.ralEbitemp,
    }),
    ...(model.ripartizionePerMensilita && { ripartizionePerMensilita: true }),
  };
}

/** Keeps only the options that apply to the contract */
function toOpzioniDatore(
  model: OpzioniDatoreFormModel,
  tipoContratto: TipoContratto,
): OpzioniDatore | undefined {
  if (!model.enabled) return undefined;

  const result: OpzioniDatore = {};
  const apprendista = tipoContratto === 'apprendistato';

  if (!apprendista && model.tassoInail > 0) result.tassoInail = model.tassoInail;
  if (tipoContratto === 'determinato' && model.rinnoviTempoDeterminato > 0) {
    result.rinnoviTempoDeterminato = model.rinnoviTempoDeterminato;
  }
  if (tipoContratto === 'determinato' && model.motivoTempoDeterminato !== 'ordinario') {
    result.motivoTempoDeterminato = model.motivoTempoDeterminato;
  }
  if (model.esonero !== 'nessuno') {
    result.esonero = {
      tipo: model.esonero,
      ...(model.esonero === 'personalizzato' && {
        percentuale: model.esoneroPercentuale,
        ...(model.esoneroTettoMensile > 0 && { tettoMensile: model.esoneroTettoMensile }),
      }),
      ...(model.esoneroMesi !== 12 && { mesi: model.esoneroMesi }),
    };
  }
  if (apprendista && model.apprendistatoFinoA9Dipendenti) {
    result.apprendistatoFinoA9Dipendenti = true;
    result.annoApprendistato = model.annoApprendistato;
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

/** Keeps the TFR options that differ from the defaults of the calculator */
function toTfr(model: TfrFormModel): OpzioniTfr | undefined {
  if (!model.enabled) return undefined;

  const result: OpzioniTfr = {};
  if (model.anniServizio > 1) result.anniServizio = model.anniServizio;
  if (model.destinazione !== 'azienda') result.destinazione = model.destinazione;
  if (model.destinazione === 'azienda' && model.inflazioneAttesa !== INFLAZIONE_ATTESA_DEFAULT) {
    result.inflazioneAttesa = model.inflazioneAttesa;
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

function toBorsaDiStudio(model: BorsaDiStudioFormModel): BorsaDiStudio | undefined {
  if (!model.enabled || model.importoAnnuo <= 0) return undefined;

  return {
    importoAnnuo: model.importoAnnuo,
  };
}

function toPremioRisultato(model: PremioRisultatoFormModel): PremioRisultato | undefined {
  if (!model.enabled || model.importo <= 0) return undefined;

  return {
    importo: model.importo,
    ...(model.coinvolgimentoParitetico && { coinvolgimentoParitetico: true }),
    ...(model.quotaConvertitaWelfare > 0 && {
      quotaConvertitaWelfare: model.quotaConvertitaWelfare,
    }),
    ...(model.quotaConvertitaPrevidenza > 0 && {
      quotaConvertitaPrevidenza: model.quotaConvertitaPrevidenza,
    }),
    ...(!model.redditoAnnoPrecedenteEntroLimite && { redditoAnnoPrecedenteEntroLimite: false }),
  };
}

export function haCaricoRipartito(
  model: CaricoRegionaleFormModel & { percentualeCarico?: number },
): boolean {
  return model.caricoRipartito || (model.percentualeCarico ?? 100) < 100;
}

function toCaricoRipartito(
  model: CaricoRegionaleFormModel & { percentualeCarico?: number },
): CaricoRipartito | undefined {
  if (!haCaricoRipartito(model)) return undefined;
  const { imponibileAltriDichiaranti } = model;
  return Number.isFinite(imponibileAltriDichiaranti) ? { imponibileAltriDichiaranti } : {};
}

function toConiuge(model: ConiugeACaricoFormModel): ConiugeACarico | undefined {
  if (!model.enabled) return undefined;

  return {
    redditoAnnuo: model.redditoAnnuo,
    ...(model.percentualeCarico !== 100 && { percentualeCarico: model.percentualeCarico }),
    ...(model.mesiCarico !== 12 && { mesiCarico: model.mesiCarico }),
    ...(model.residenteEstero && { residenteEstero: true }),
    ...(model.disabile && { disabile: true, caricoRipartito: toCaricoRipartito(model) }),
  };
}

function toFigli(models: FiglioACaricoFormModel[]): FiglioACarico[] | undefined {
  if (models.length === 0) return undefined;

  return models.map((m) => ({
    eta: m.eta,
    disabile: m.disabile,
    ...((m.percentualeCarico ?? 0) !== 100 && { percentualeCarico: m.percentualeCarico ?? 0 }),
    ...((m.mesiCarico ?? 12) !== 12 && { mesiCarico: m.mesiCarico ?? 12 }),
    ...(m.residenteEstero && { residenteEstero: true }),
    ...(m.disabile && { caricoRipartito: toCaricoRipartito(m) }),
  }));
}

function toAscendenti(models: AscendenteACaricoFormModel[]): AscendenteACarico[] | undefined {
  if (models.length === 0) return undefined;

  return models.map((m) => ({
    redditoAnnuo: m.redditoAnnuo,
    convivente: m.convivente,
    ...((m.percentualeCarico ?? 100) !== 100 && { percentualeCarico: m.percentualeCarico ?? 100 }),
    ...((m.mesiCarico ?? 12) !== 12 && { mesiCarico: m.mesiCarico ?? 12 }),
    ...(m.residenteEstero && { residenteEstero: true }),
  }));
}

/** Some dependant lives abroad, so the citizenship decides their deductions */
export function haFamiliariEsteri(model: StipendioFormModel): boolean {
  return (
    (model.coniuge.enabled && model.coniuge.residenteEstero) ||
    model.figli.some((figlio) => figlio.residenteEstero) ||
    model.ascendenti.some((ascendente) => ascendente.residenteEstero)
  );
}

/** Without a spouse, the first child can take the spouse deduction */
export function puoEssereGenitoreSolo(model: StipendioFormModel): boolean {
  return !model.coniuge.enabled && model.figli.length > 0;
}

/** Keeps the custom funds with at least one contribution */
function toFondiPersonalizzati(
  models: FondoPersonalizzatoFormModel[],
): FondoPersonalizzato[] | undefined {
  const fondi = models
    .filter((m) => m.contributoLavoratore > 0 || m.contributoDatore > 0)
    .map((m) => ({
      ...(m.nome.trim() && { nome: m.nome.trim() }),
      contributoLavoratore: m.contributoLavoratore,
      contributoDatore: m.contributoDatore,
      trattamento: m.trattamento,
      ...(m.dirigente && { dirigente: true }),
    }));
  return fondi.length > 0 ? fondi : undefined;
}

/**
 * Converts the form model to the domain InputCalcoloStipendio type.
 * Returns null if required fields are missing.
 */
export function toInputCalcoloStipendio(model: StipendioFormModel): InputCalcoloStipendio | null {
  if (!model.ral || Number.isNaN(model.ral)) {
    return null;
  }

  // Borsa di studio: input semplificato (solo importo + copertura pensionistica)
  if (model.tipoContratto === 'borsaDiStudio') {
    return {
      ral: model.ral,
      mensilita: 12,
      tipoContratto: 'borsaDiStudio',
      annoFiscale: Number(model.annoFiscale) as AnnoFiscale,
      regione: model.regione.toUpperCase(),
      comune: model.comune.toUpperCase(),
      ...(model.altraCoperturaPensionistica && { altraCoperturaPensionistica: true }),
    };
  }

  if (!model.regione || !model.comune) {
    return null;
  }

  const {
    enabled: agevolazioniMadriAttive,
    altriRedditiLavoro,
    ...datiMadre
  } = model.lavoratriceMadre;
  const oneriDetraibili = model.oneriDetraibili.filter((onere) => onere.spesa > 0);
  const { redditiSostitutivi, altriRedditiSogliaAddizionale = 0 } = model;
  const { enabled: componentiAttive, ...componenti } = model.componentiSostitutive;
  const parametri = parametriModulo(model.annoFiscale);
  const regole = parametri.componentiSostitutive;
  const agevolazioneVeneto = haAgevolazioneContribuenteDisabile(
    parametri.addizionali,
    model.regione,
  );
  return {
    ral: model.ral,
    mensilita: Number(model.mensilita) as 12 | 13 | 14 | 15,
    tipoContratto: model.tipoContratto,
    annoFiscale: Number(model.annoFiscale) as AnnoFiscale,
    regione: model.regione.toUpperCase(),
    comune: model.comune.toUpperCase(),

    // Optional fields
    ...(model.retribuzioneVariabile > 0 && {
      retribuzioneVariabile: model.retribuzioneVariabile,
      ...(model.retribuzioneVariabileUtileTfr > 0 && {
        retribuzioneVariabileUtileTfr: model.retribuzioneVariabileUtileTfr,
      }),
    }),
    ...(model.giorniLavorati > 0 && { giorniLavorati: model.giorniLavorati }),
    ...(model.ragguagliaMinimoDetrazioneLavoro && { ragguagliaMinimoDetrazioneLavoro: true }),
    ...(model.aziendaConCigs && { aziendaConCigs: true }),
    ...(!model.iscrittoPost1996 && { iscrittoPost1996: false }),
    ...(model.altriRedditi > 0 && { altriRedditi: model.altriRedditi }),
    ...(model.altriRapporti.redditoImponibile > 0 && {
      altriRapporti: {
        redditoImponibile: model.altriRapporti.redditoImponibile,
        ...(model.altriRapporti.giorniAggiuntivi > 0 && {
          giorniAggiuntivi: model.altriRapporti.giorniAggiuntivi,
        }),
        ...(model.altriRapporti.aTempoDeterminato && { aTempoDeterminato: true }),
      },
    }),
    ...(altriRedditiSogliaAddizionale > 0 && { altriRedditiSogliaAddizionale }),
    ...(Object.values(redditiSostitutivi).some((reddito) => reddito > 0) && { redditiSostitutivi }),
    ...(model.genitoreSolo && puoEssereGenitoreSolo(model) && { genitoreSolo: true }),
    ...(!model.cittadinanzaUeSee && haFamiliariEsteri(model) && { cittadinanzaUeSee: false }),
    ...(agevolazioneVeneto && model.contribuenteDisabile && { contribuenteDisabile: true }),
    ...(agevolazioneVeneto &&
      model.altroFamiliareDisabile.enabled && {
        altroFamiliareDisabileACarico: {
          caricoRipartito: toCaricoRipartito(model.altroFamiliareDisabile),
        },
      }),
    ...(model.altreDetrazioni > 0 && { altreDetrazioni: model.altreDetrazioni }),
    ...(model.rateDetrazioniFinoAl2021 > 0 && {
      rateDetrazioniFinoAl2021: model.rateDetrazioniFinoAl2021,
    }),
    ...(oneriDetraibili.length > 0 && { oneriDetraibili }),
    ...(componentiAttive && {
      componentiSostitutive: {
        ...componenti,
        incrementiCcnl: regole.incrementiCcnl ? componenti.incrementiCcnl : 0,
        retribuzioneAgevolabileTurismo: regole.turismo
          ? componenti.retribuzioneAgevolabileTurismo
          : 0,
      },
    }),
    ...(model.haFigliACarico && { haFigliACarico: true }),
    ...(parametri.fringeBenefit.sogliaUnder31 !== undefined && model.under31 && { under31: true }),
    ...(agevolazioniMadriAttive &&
      mostraAgevolazioniMadri(model.annoFiscale) && {
        lavoratriceMadre: {
          ...datiMadre,
          ...(altriRedditiLavoro > 0 && { altriRedditiLavoro }),
        },
      }),
    ...Object.fromEntries(
      parametri.fondi.contrattuali
        .filter((fondo) => model[fondo.id])
        .map((fondo) => [fondo.id, true]),
    ),
    ...(model.regimeImpatriati !== 'nessuno' && { regimeImpatriati: model.regimeImpatriati }),
    ...(model.regimeImpatriati === 'nuovo' &&
      model.regimeImpatriatiMinorenni && { regimeImpatriatiMinorenni: true }),
    ...(mostraPrimoImpiego(model) && model.primoImpiegoStabile && { primoImpiegoStabile: true }),

    // Nested objects
    ...(() => {
      const borsaDiStudio = toBorsaDiStudio(model.borsaDiStudio);
      return borsaDiStudio ? { borsaDiStudio } : {};
    })(),
    ...(() => {
      const premioRisultato = toPremioRisultato(model.premioRisultato);
      return premioRisultato ? { premioRisultato } : {};
    })(),
    ...(() => {
      const fondoPensioneIntegrativo = toFondoPensioneIntegrativo(
        model.fondoPensioneIntegrativo,
        parametri.fondi.presetPensione,
      );
      return fondoPensioneIntegrativo ? { fondoPensioneIntegrativo } : {};
    })(),
    ...(() => {
      const coniuge = toConiuge(model.coniuge);
      return coniuge ? { coniuge } : {};
    })(),
    ...(() => {
      const fringeBenefit = toFringeBenefit(model.fringeBenefit);
      return fringeBenefit ? { fringeBenefit } : {};
    })(),
    ...(() => {
      const rimborsiTrasferta = toRimborsiTrasferta(model.rimborsiTrasferta);
      return rimborsiTrasferta ? { rimborsiTrasferta } : {};
    })(),
    ...(() => {
      const benefitNonTassati = toBenefitNonTassati(model.benefitNonTassati);
      return benefitNonTassati ? { benefitNonTassati } : {};
    })(),
    ...(() => {
      const rimborsoAffittoNeoassunto = toRimborsoAffittoNeoassunto(
        model.rimborsoAffittoNeoassunto,
      );
      return rimborsoAffittoNeoassunto ? { rimborsoAffittoNeoassunto } : {};
    })(),
    ...(() => {
      const opzioniDatore = toOpzioniDatore(model.opzioniDatore, model.tipoContratto);
      return opzioniDatore ? { opzioniDatore } : {};
    })(),
    ...(() => {
      const tfr = toTfr(model.tfr);
      return tfr ? { tfr } : {};
    })(),

    // Arrays
    ...(() => {
      const figli = toFigli(model.figli);
      return figli ? { figli } : {};
    })(),
    ...(() => {
      const ascendenti = toAscendenti(model.ascendenti);
      return ascendenti ? { ascendenti } : {};
    })(),
    ...(() => {
      const fondiPersonalizzati = toFondiPersonalizzati(model.fondiPersonalizzati);
      return fondiPersonalizzati ? { fondiPersonalizzati } : {};
    })(),
  };
}
