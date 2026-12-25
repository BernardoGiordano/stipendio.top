import {
  AssegnazioneAutoAziendale,
  AscendenteACarico,
  AutoAziendale,
  BenefitNonTassati,
  BorsaDiStudio,
  BustaPaga,
  CategoriaEntrata,
  ConiugeACarico,
  DettaglioBenefitNonTassati,
  DettaglioBorsaDiStudio,
  DettaglioBustePaga,
  DettaglioContributiInps,
  DettaglioCuneoFiscale,
  DettaglioDetrazioniFamiliari,
  DettaglioDetrazioniLavoro,
  DettaglioFringeBenefit,
  DettaglioIrpef,
  DettaglioPremioRisultato,
  DettaglioPrimoImpiego,
  DettaglioRegimeImpatriati,
  DettaglioRimborsiTrasferta,
  DettaglioTrasfertista,
  DettaglioRimborsoAffittoNeoassunto,
  DettaglioTrattamentoIntegrativo,
  DestinazioneVoce,
  DettaglioAddizionali,
  FamiliareACarico,
  FiglioACarico,
  FringeBenefit,
  InputCalcoloStipendio,
  OutputCalcoloStipendio,
  PremioRisultato,
  RegimeImpatriati,
  RiepilogoDetrazioni,
  ModalitaRimborso,
  RimborsiTrasferta,
  RimborsoAffittoNeoassunto,
  TipoContratto,
  Trasferta,
  Trasfertista,
  VittoAlloggioACarico,
  VoceEntrata,
  VoceTrattenuta,
} from '../types';
import { calcolaAddizionali } from '../addizionali/addizionali';
import { calcolaFondi, dettagliFondi } from '../fondi/fondi';
import { calcolaCostiDatore } from '../datore/datore';
import { calcolaDetrazioniOneri } from '../detrazioni-oneri';
import {
  calcolaQuoteComponentiSostitutive,
  dettaglioComponenteSostitutiva,
  VOCE_TURISMO,
} from '../componenti-sostitutive';
import { calcolaRegimeImpatriati, normalizzaRegimeImpatriati } from '../regime-impatriati';
import { calcolaTfr } from '../tfr/tfr';
import type {
  ParametriAutoAziendale,
  ParametriContributiInps,
  ParametriCuneoFiscale,
  ParametriDetrazioneConiuge,
  ParametriDetrazioniFamiliari,
  ParametriDetrazioniLavoro,
  ParametriFiscali,
  ParametriGestioneSeparataBorse,
  ParametriPremioRisultato,
  ParametriPrimoImpiego,
  ParametriTrasferta,
  ParametriTrattamentoIntegrativo,
  Scaglione,
} from '../parametri/types';
import { calcolaPrimoImpiego, regolaPrimoImpiego } from '../primo-impiego';
import { percepitaAParte, ripartisci, somma, totali } from '../ripartizione';
import {
  agevolazioneLavoratriceMadre,
  calcolaEsoneroMadri,
  spettaBonusMamme,
  VOCE_BONUS_MAMME,
} from '../lavoratrice-madre';

/** Descrizione della trattenuta dei contributi INPS a carico del lavoratore */
export const VOCE_CONTRIBUTI_INPS = 'Contributi INPS';

/** Giorni di erogazione dei buoni pasto se non indicati */
const GIORNI_BUONI_PASTO_DEFAULT = 220;

/** Assegnazioni in salvaguardia ai sensi dell'art. 1, c. 48-bis, L. 207/2024 */
export function autoInRegimeCO2(assegnazione: AssegnazioneAutoAziendale): boolean {
  return assegnazione === 'daLuglio2020Al2024' || assegnazione === 'nel2025ConOrdineEntro2024';
}

function percentualeBaseAuto(
  auto: AutoAziendale,
  assegnazione: AssegnazioneAutoAziendale,
  params: ParametriAutoAziendale,
): number {
  if (assegnazione === 'contrattoEntroGiugno2020') {
    return params.percentualeContrattiEntroGiugno2020;
  }

  const co2 = auto.emissioniCO2;
  if (autoInRegimeCO2(assegnazione) && co2 !== undefined) {
    const fascia = params.fasceCO2.find(({ limite }) => co2 <= limite) ?? params.fasceCO2.at(-1);
    if (fascia) return fascia.percentuale;
  }

  switch (auto.tipoAlimentazione) {
    case 'elettrico':
      return params.percentualeElettrico;
    case 'ibrido_plugin':
      return params.percentualeIbridoPlugIn;
    default:
      return params.percentualeAltri;
  }
}

function calcolaFringeBenefitAuto(
  auto: AutoAziendale,
  annoFiscale: number,
  params: ParametriAutoAziendale,
): NonNullable<DettaglioFringeBenefit['autoAziendale']> {
  const mesi = auto.mesiUtilizzo ?? 12;
  const trattenuta = auto.trattenutaDipendente ?? 0;
  const assegnazione =
    auto.assegnazione ?? (auto.assegnatoPre2025 ? 'daLuglio2020Al2024' : 'ordinaria');

  const percentuale = percentualeBaseAuto(auto, assegnazione, params);
  const applicaCorrettivo = assegnazione !== 'contrattoEntroGiugno2020';
  const annoImmatricolazione = auto.annoPrimaImmatricolazione;
  const maggiorazioneVetusta =
    applicaCorrettivo &&
    annoImmatricolazione !== undefined &&
    annoFiscale > annoImmatricolazione + params.anniVetusta
      ? params.maggiorazioneVetusta
      : 0;
  const maggiorazioneAccessori =
    applicaCorrettivo && auto.accessoriNonInclusi ? params.maggiorazioneAccessori : 0;
  const valoreAnnuo = auto.costoKmAci * params.percorrenzaConvenzionale * percentuale;
  const valoreMaggiorato = valoreAnnuo * (1 + maggiorazioneVetusta) * (1 + maggiorazioneAccessori);
  const valoreRapportato = (valoreMaggiorato * mesi) / 12;
  const valoreNetto = Math.max(0, valoreRapportato - trattenuta);

  return {
    valore: valoreNetto,
    percentualeApplicata: percentuale,
    maggiorazioneVetusta,
    maggiorazioneAccessori,
    mesiUtilizzo: mesi,
  };
}

function calcolaFringeBenefit(
  fringeBenefit: FringeBenefit | undefined,
  haFigliACarico: boolean,
  under31: boolean,
  parametri: ParametriFiscali,
): DettaglioFringeBenefit {
  const { sogliaSenzaFigli, sogliaConFigli, sogliaUnder31 } = parametri.fringeBenefit;
  const sogliaEsenzione = Math.max(
    haFigliACarico ? sogliaConFigli : sogliaSenzaFigli,
    under31 ? (sogliaUnder31 ?? 0) : 0,
  );

  if (!fringeBenefit) {
    return {
      valoreTotaleLordo: 0,
      autoAziendale: null,
      trattenutaAutoDipendente: 0,
      sogliaEsenzione,
      sogliaSuperata: false,
      valoreImponibile: 0,
      valoreEsente: 0,
      valoreMonetarioImponibile: 0,
      valoreInNaturaImponibile: 0,
      valoreAutoImponibile: 0,
    };
  }

  let autoAziendaleDettaglio: DettaglioFringeBenefit['autoAziendale'] = null;
  let valoreAuto = 0;
  let trattenutaAutoDipendente = 0;

  if (fringeBenefit.autoAziendale) {
    const calcolo = calcolaFringeBenefitAuto(
      fringeBenefit.autoAziendale,
      parametri.anno,
      parametri.autoAziendale,
    );
    autoAziendaleDettaglio = calcolo;
    valoreAuto = calcolo.valore;
    trattenutaAutoDipendente = fringeBenefit.autoAziendale.trattenutaDipendente ?? 0;
  }

  // Rimborsi di spese del dipendente, pagati in denaro
  const valoreMonetario =
    (fringeBenefit.rimborsoUtenze ?? 0) +
    (fringeBenefit.rimborsoAffitto ?? 0) +
    (fringeBenefit.rimborsoInteressiMutuo ?? 0);

  // Buoni, beni e servizi, auto esclusa
  const valoreInNatura =
    (fringeBenefit.buoniAcquisto ?? 0) +
    (fringeBenefit.buoniCarburante ?? 0) +
    (fringeBenefit.altri ?? 0);

  const valoreTotaleLordo = valoreAuto + valoreMonetario + valoreInNatura;

  const sogliaSuperata = valoreTotaleLordo > sogliaEsenzione;
  const valoreImponibile = sogliaSuperata ? valoreTotaleLordo : 0;
  const valoreEsente = sogliaSuperata ? 0 : valoreTotaleLordo;

  // L'imponibile non dipende dalla forma di erogazione, il netto in denaro sì
  const valoreAutoImponibile = sogliaSuperata ? valoreAuto : 0;
  const valoreMonetarioImponibile = sogliaSuperata ? valoreMonetario : 0;
  const valoreInNaturaImponibile = sogliaSuperata ? valoreInNatura : 0;

  return {
    valoreTotaleLordo,
    autoAziendale: autoAziendaleDettaglio,
    trattenutaAutoDipendente,
    sogliaEsenzione,
    sogliaSuperata,
    valoreImponibile,
    valoreEsente,
    valoreMonetarioImponibile,
    valoreInNaturaImponibile,
    valoreAutoImponibile,
  };
}

/** Modalità di rimborso, anche come scelta nel form («nessuna» se non indicata) */
type ModalitaRimborsoScelta = ModalitaRimborso | 'nessuna' | undefined;

/** Sistemi di rimborso che erogano un'indennità giornaliera */
export function conIndennitaTrasferta(modalitaRimborso: ModalitaRimborsoScelta): boolean {
  return modalitaRimborso === 'forfettario' || modalitaRimborso === 'misto';
}

/** Regime dei trasfertisti (art. 51, c. 6, TUIR), alternativo ai sistemi del c. 5 */
export function regimeTrasfertista(modalitaRimborso: ModalitaRimborsoScelta): boolean {
  return modalitaRimborso === 'trasfertista';
}

/**
 * Limite giornaliero esente dell'indennità di trasferta (art. 51, c. 5, TUIR).
 * Solo il sistema misto lo riduce. Il limite ridotto è arrotondato al centesimo,
 * come i valori ufficiali: 30,99 e 15,49 € in Italia, 51,65 e 25,82 € all'estero.
 */
export function limiteIndennitaTrasferta(
  trasferta: Pick<Trasferta, 'destinazione' | 'vittoAlloggioACarico'>,
  modalitaRimborso: ModalitaRimborsoScelta,
  params: ParametriTrasferta,
): number {
  const limite =
    trasferta.destinazione === 'estero' ? params.indennitaEstero : params.indennitaItalia;
  const vittoAlloggio: VittoAlloggioACarico =
    modalitaRimborso === 'misto' ? (trasferta.vittoAlloggioACarico ?? 'nessuno') : 'nessuno';
  return Math.round(limite * (1 - params.riduzione[vittoAlloggio]) * 100) / 100;
}

/** Indennità divisa tra quota imponibile ed esente, più le spese pagate dall'azienda */
function calcolaTrasfertista(
  trasfertista: Trasfertista | undefined,
  quotaImponibile: number,
): DettaglioTrasfertista {
  const indennita = trasfertista?.indennitaAnnua ?? 0;
  const indennitaTassata = indennita * quotaImponibile;
  return {
    indennita,
    indennitaEsente: indennita - indennitaTassata,
    indennitaTassata,
    speseAzienda: trasfertista?.speseAzienda ?? 0,
  };
}

function calcolaRimborsiTrasferta(
  rimborsi: RimborsiTrasferta | undefined,
  params: ParametriTrasferta,
): DettaglioRimborsiTrasferta {
  if (!rimborsi) {
    return {
      rimborsoForfettarioEsente: 0,
      rimborsoDocumentatoEsente: 0,
      indennitaEccedente: 0,
      rimborsiSpeseTassati: 0,
      trasfertista: null,
      rimborsiTassati: 0,
      totaleTassato: 0,
      totaleEsente: 0,
      totaleRimborsi: 0,
    };
  }

  let rimborsoForfettarioEsente = 0;
  let rimborsoDocumentatoEsente = 0;
  let indennitaEccedente = 0;
  let rimborsiSpeseTassati = 0;

  const forfettario = rimborsi.modalitaRimborso === 'forfettario';
  const trasfertista = regimeTrasfertista(rimborsi.modalitaRimborso)
    ? calcolaTrasfertista(rimborsi.trasfertista, params.quotaImponibileTrasfertista)
    : null;

  if (conIndennitaTrasferta(rimborsi.modalitaRimborso)) {
    for (const trasferta of rimborsi.trasferte ?? []) {
      // Il limite si riduce anche con vitto o alloggio forniti gratuitamente (Circ. AE 15/E/2025)
      const limite =
        trasferta.giorni * limiteIndennitaTrasferta(trasferta, rimborsi.modalitaRimborso, params);
      const erogato =
        trasferta.indennitaGiornaliera === undefined
          ? limite
          : trasferta.giorni * trasferta.indennitaGiornaliera;

      // Oltre il limite l'indennità concorre al reddito (art. 51, c. 5, TUIR)
      rimborsoForfettarioEsente += Math.min(erogato, limite);
      indennitaEccedente += Math.max(0, erogato - limite);
    }
  }

  const rimborsoVitto = rimborsi.rimborsoVitto ?? 0;
  const rimborsoAlloggio = rimborsi.rimborsoAlloggio ?? 0;
  const rimborsoViaggio = rimborsi.rimborsoViaggio ?? 0;
  const rimborsoKm = rimborsi.rimborsoKm ?? 0;
  // Il rimborso km è esente solo fuori comune ed entro le tariffe ACI (art. 51, c. 5, TUIR)
  const rimborsoKmImponibile = rimborsi.rimborsoKmImponibile ?? 0;

  const pagamentiTracciabili = rimborsi.pagamentiTracciabili ?? true;

  // Nel sistema forfettario vitto e alloggio rimborsati sono tassati (Circ. AE 15/E/2025).
  // Il regime del trasfertista è alternativo al c. 5: oltre al 50% dell'indennità non sono
  // previste esclusioni, neppure per viaggio e chilometri (Cass. 24148/2025)
  if (trasfertista) {
    rimborsiSpeseTassati =
      rimborsoVitto + rimborsoAlloggio + rimborsoViaggio + rimborsoKm + rimborsoKmImponibile;
  } else if (pagamentiTracciabili && !forfettario) {
    rimborsoDocumentatoEsente = rimborsoVitto + rimborsoAlloggio + rimborsoViaggio + rimborsoKm;
    rimborsiSpeseTassati = rimborsoKmImponibile;
  } else {
    rimborsiSpeseTassati = rimborsoVitto + rimborsoAlloggio + rimborsoKmImponibile;
    rimborsoDocumentatoEsente = rimborsoViaggio + rimborsoKm;
  }

  const rimborsiTassati =
    rimborsiSpeseTassati + indennitaEccedente + (trasfertista?.indennitaTassata ?? 0);
  const totaleTassato = rimborsiTassati + (trasfertista?.speseAzienda ?? 0);
  const totaleEsente =
    rimborsoForfettarioEsente + rimborsoDocumentatoEsente + (trasfertista?.indennitaEsente ?? 0);
  const totaleRimborsi = totaleEsente + totaleTassato;

  return {
    rimborsoForfettarioEsente,
    rimborsoDocumentatoEsente,
    indennitaEccedente,
    rimborsiSpeseTassati,
    trasfertista,
    rimborsiTassati,
    totaleTassato,
    totaleEsente,
    totaleRimborsi,
  };
}

/**
 * @param assistenzaSanitariaEsente quota dei contributi sanitari welfare entro il limite di
 * €3.615,20, condiviso con i fondi sanitari contrattuali e calcolato nella sezione fondi
 */
function calcolaBenefitNonTassati(
  benefit: BenefitNonTassati | undefined,
  assistenzaSanitariaEsente: number,
  buoniPasto: ParametriFiscali['buoniPasto'],
): DettaglioBenefitNonTassati {
  if (!benefit) {
    return {
      previdenzaComplementare: 0,
      assistenzaSanitaria: 0,
      assistenzaSanitariaTassata: 0,
      buoniPastoEsenti: 0,
      buoniPastoTassati: 0,
      altriWelfare: 0,
      totaleEsente: 0,
      totaleTassato: 0,
    };
  }

  // I contributi al fondo pensione versati tramite welfare non sono trattati qui: sono
  // reddito del dipendente (art. 51 TUIR) dedotto entro il plafond di €5.300 condiviso con il
  // fondo pensione integrativo (art. 10, c. 1, lett. e-bis, TUIR), nella sezione previdenza.
  const previdenza = benefit.previdenzaComplementare ?? 0;

  // L'eccedenza è reddito imponibile IRPEF ma non INPS (art. 12, c. 4, lett. f, L. 153/1969):
  // non entra in busta e non concorre all'imponibile previdenziale
  const sanita = Math.min(benefit.assistenzaSanitaria ?? 0, assistenzaSanitariaEsente);
  const sanitaEccedente = Math.max(0, (benefit.assistenzaSanitaria ?? 0) - sanita);

  const buoniPastoTotale = benefit.buoniPasto ?? 0;
  const sogliaGiornaliera = benefit.buoniPastoElettronici
    ? buoniPasto.elettronici
    : buoniPasto.cartacei;

  // Il limite è giornaliero (art. 51, c.2, lett. c, TUIR), per buoni di pari importo.
  const giorniBuoniPasto = benefit.giorniBuoniPasto ?? GIORNI_BUONI_PASTO_DEFAULT;
  const sogliaAnnuaBuoniPasto = sogliaGiornaliera * giorniBuoniPasto;
  const buoniPastoEsenti = Math.min(buoniPastoTotale, sogliaAnnuaBuoniPasto);
  const buoniPastoTassati = Math.max(0, buoniPastoTotale - sogliaAnnuaBuoniPasto);

  const altriWelfare =
    (benefit.abbonamentoTrasporto ?? 0) + (benefit.serviziWelfare ?? 0) + (benefit.altri ?? 0);

  const totaleEsente = sanita + buoniPastoEsenti + altriWelfare;
  const totaleTassato = buoniPastoTassati;

  return {
    previdenzaComplementare: previdenza,
    assistenzaSanitaria: sanita,
    assistenzaSanitariaTassata: sanitaEccedente,
    buoniPastoEsenti,
    buoniPastoTassati,
    altriWelfare,
    totaleEsente,
    totaleTassato,
  };
}

/**
 * Rimborso affitto neoassunti 2025 (art. 1, c. 386-389, L. 207/2024). Per i primi due anni
 * dall'assunzione le somme non concorrono al reddito IRPEF entro €5.000 per annualità; la
 * franchigia non vale ai fini contributivi, quindi l'intero importo entra nell'imponibile
 * previdenziale. La misura è autonoma dalla soglia fringe benefit dei commi 390-391
 * (Circ. AdE 4/E/2025, par. 2.7)
 */
function calcolaRimborsoAffittoNeoassunto(
  rimborso: RimborsoAffittoNeoassunto | undefined,
  { limiteEsenzione }: ParametriFiscali['rimborsoAffittoNeoassunto'],
): DettaglioRimborsoAffittoNeoassunto | null {
  const importo = rimborso?.importo ?? 0;
  if (importo <= 0) return null;

  const requisiti = rimborso?.requisiti ?? false;
  const importoEsente = requisiti ? Math.min(importo, limiteEsenzione) : 0;

  return {
    importo,
    requisiti,
    limiteEsenzione,
    importoEsente,
    importoImponibile: importo - importoEsente,
  };
}

function calcolaContributiInps(
  ral: number,
  tipoContratto: TipoContratto,
  aziendaConCigs: boolean,
  iscrittoPost1996: boolean,
  params: ParametriContributiInps,
): DettaglioContributiInps {
  let aliquotaBase: number;
  if (tipoContratto === 'apprendistato') {
    aliquotaBase = params.apprendista;
  } else if (aziendaConCigs) {
    aliquotaBase = params.base + params.quotaCigs;
  } else {
    aliquotaBase = params.base;
  }

  const imponibilePrevidenziale = entroMassimale(ral, iscrittoPost1996, params.massimale);

  const contributiBase = imponibilePrevidenziale * aliquotaBase;

  let contributoAggiuntivo = 0;
  if (imponibilePrevidenziale > params.sogliaAggiuntivo) {
    const eccedenza = imponibilePrevidenziale - params.sogliaAggiuntivo;
    contributoAggiuntivo = eccedenza * params.aggiuntivo;
  }

  return {
    imponibilePrevidenziale,
    aliquotaApplicata: aliquotaBase,
    contributiBase,
    contributoAggiuntivo,
    esoneroLavoratriceMadre: 0,
    totaleContributi: contributiBase + contributoAggiuntivo,
  };
}

/** Imponibile entro il massimale contributivo, che vale solo per gli iscritti dal 1996 */
function entroMassimale(imponibile: number, iscrittoPost1996: boolean, massimale: number): number {
  return iscrittoPost1996 ? Math.min(imponibile, massimale) : imponibile;
}

function calcolaIrpefLorda(imponibile: number, scaglioni: readonly Scaglione[]): DettaglioIrpef {
  let impostaTotale = 0;
  let imponibileResiduo = imponibile;
  let limiteInferiore = 0;
  const dettaglioScaglioni: DettaglioIrpef['dettaglioScaglioni'] = [];

  for (let i = 0; i < scaglioni.length && imponibileResiduo > 0; i++) {
    const scaglione = scaglioni[i];
    const limiteSuperiore = scaglione.limite;
    const ampiezzaScaglione = limiteSuperiore - limiteInferiore;
    const imponibileScaglione = Math.min(imponibileResiduo, ampiezzaScaglione);
    const impostaScaglione = imponibileScaglione * scaglione.aliquota;

    dettaglioScaglioni.push({
      scaglione: i + 1,
      imponibileScaglione,
      aliquota: scaglione.aliquota,
      impostaScaglione,
    });

    impostaTotale += impostaScaglione;
    imponibileResiduo -= imponibileScaglione;
    limiteInferiore = limiteSuperiore;
  }

  return {
    imponibileIrpef: imponibile,
    irpefLorda: impostaTotale,
    dettaglioScaglioni,
  };
}

function calcolaDetrazioniLavoroDipendente(
  redditoComplessivo: number,
  giorniLavorati: number,
  haRapportiATermine: boolean,
  ragguagliaMinimo: boolean,
  params: ParametriDetrazioniLavoro,
): DettaglioDetrazioniLavoro {
  const coefficienteGiorni = giorniLavorati / 365;
  let detrazioneTeorica = 0;
  let minimo = 0;

  if (redditoComplessivo <= params.sogliaFascia1) {
    detrazioneTeorica = params.importoFascia1;
    if (giorniLavorati > 0) {
      // Nel calcolo annuo basta un rapporto a termine per applicare il minimo più alto.
      // Il sostituto può invece ragguagliare il minimo al periodo di lavoro (Circ. AdE 15/E/2007, § 2.3).
      minimo = haRapportiATermine ? params.minimoDeterminato : params.minimoIndeterminato;
      if (ragguagliaMinimo) minimo *= coefficienteGiorni;
    }
  } else if (redditoComplessivo <= params.sogliaFascia2) {
    const coefficiente =
      (params.sogliaFascia2 - redditoComplessivo) / (params.sogliaFascia2 - params.sogliaFascia1);
    detrazioneTeorica = params.importoBase + params.importoVariabileFascia2 * coefficiente;
  } else if (redditoComplessivo <= params.sogliaFascia3) {
    const coefficiente =
      (params.sogliaFascia3 - redditoComplessivo) / (params.sogliaFascia3 - params.sogliaFascia2);
    detrazioneTeorica = params.importoBase * coefficiente;
  } else {
    detrazioneTeorica = 0;
  }

  let maggiorazione = 0;
  if (
    redditoComplessivo > params.maggiorazione.oltre &&
    redditoComplessivo <= params.maggiorazione.finoA
  ) {
    maggiorazione = params.maggiorazione.importo;
  }

  // La maggiorazione spetta per intero, senza ragguaglio al periodo di lavoro
  // (Circ. AdE 4/E/2022, par. 1.2)
  const detrazioneEffettiva =
    Math.max(detrazioneTeorica * coefficienteGiorni, minimo) + maggiorazione;

  return {
    detrazioneTeorica,
    maggiorazione,
    coefficienteGiorni,
    ...(minimo > 0 && { minimo }),
    detrazioneEffettiva,
  };
}

/** Detrazione per il coniuge a carico per l'intero anno (art. 12, c. 1, lett. a e b, TUIR) */
function importoDetrazioneConiuge(
  redditoComplessivo: number,
  params: ParametriDetrazioneConiuge,
): number {
  if (redditoComplessivo <= params.sogliaFascia1) {
    return Math.max(
      0,
      params.importoBaseFascia1 -
        params.coefficienteRiduzioneFascia1 * (redditoComplessivo / params.sogliaFascia1),
    );
  }
  if (redditoComplessivo <= params.sogliaFascia2) {
    const maggiorazione = params.maggiorazioni.find(
      ({ oltre, finoA }) => redditoComplessivo > oltre && redditoComplessivo <= finoA,
    );
    return params.importoFissoFascia2 + (maggiorazione?.importo ?? 0);
  }
  if (redditoComplessivo <= params.sogliaFascia3) {
    return (
      (params.importoFissoFascia2 * (params.sogliaFascia3 - redditoComplessivo)) /
      (params.sogliaFascia3 - params.sogliaFascia2)
    );
  }
  return 0;
}

function calcolaDetrazioneConiuge(
  redditoComplessivo: number,
  coniuge: ConiugeACarico | undefined,
  params: ParametriDetrazioneConiuge,
): number {
  if (!coniuge) return 0;

  return (
    importoDetrazioneConiuge(redditoComplessivo, params) *
    quotaCarico(coniuge.percentualeCarico) *
    coefficienteMesi(coniuge.mesiCarico)
  );
}

/** Quota della detrazione attribuita al contribuente, tra 0 e 1 (100% se non indicata) */
function quotaCarico(percentualeCarico: number | undefined): number {
  if (percentualeCarico === undefined || !Number.isFinite(percentualeCarico)) return 1;
  return Math.min(100, Math.max(0, percentualeCarico)) / 100;
}

/**
 * Le detrazioni per i familiari residenti all'estero non spettano ai contribuenti che non sono
 * cittadini italiani, di uno Stato UE o SEE (art. 12 TUIR, come modificato dalla L. 207/2024, art. 1, c. 11)
 */
function detrazioneSpetta(
  familiare: Pick<FamiliareACarico, 'residenteEstero'>,
  cittadinanzaUeSee: boolean,
): boolean {
  return cittadinanzaUeSee || !familiare.residenteEstero;
}

/** Quota dell'anno in cui il familiare è a carico: le detrazioni sono rapportate a mese (art. 12, c. 3, TUIR) */
function coefficienteMesi(mesiCarico: number | undefined): number {
  return Math.min(12, Math.max(0, mesiCarico ?? 12)) / 12;
}

/** Il figlio rispetta il limite di reddito per essere a carico (art. 12, comma 2, TUIR) */
function isFiglioACarico(figlio: FiglioACarico, params: ParametriDetrazioniFamiliari): boolean {
  const limiteReddito =
    figlio.eta <= params.etaMassimaFigliGiovani
      ? params.limiteRedditoFigliGiovani
      : params.limiteRedditoCarico;
  return (figlio.redditoAnnuo ?? 0) <= limiteReddito;
}

function calcolaDetrazioneFigli(
  redditoComplessivo: number,
  figliACarico: FiglioACarico[],
  primoFiglioComeConiuge: boolean,
  params: ParametriDetrazioniFamiliari,
  paramsConiuge: ParametriDetrazioneConiuge,
): { detrazione: number; numeroFigli: number } {
  // Il coefficiente comune conta i figli che danno diritto alla detrazione per almeno un mese
  // (art. 12, c. 1, lett. c, TUIR e circolare di liquidazione 730/2026, par. 19.7.1).
  const figliConDetrazione = figliACarico.filter(
    (figlio) =>
      figlio.eta >= params.etaMinimaFigli &&
      (figlio.eta < params.etaMassimaFigli || figlio.disabile) &&
      (figlio.mesiCarico ?? 12) > 0,
  );
  const numeroFigli = figliConDetrazione.length;
  if (numeroFigli === 0) {
    return { detrazione: 0, numeroFigli: 0 };
  }

  const coefficiente =
    params.coefficienteBaseFigli + (numeroFigli - 1) * params.incrementoPerFiglio;
  const rapporto = Math.max(0, (coefficiente - redditoComplessivo) / coefficiente);
  const detrazioneAnnuaPerFiglio = params.importoTeoricoFigli * rapporto;

  // In mancanza dell'altro genitore, al primo figlio spetta la detrazione per il coniuge se più
  // conveniente (art. 12, c. 1, lett. c, TUIR). Il primo figlio è il più grande tra quelli con
  // diritto alla detrazione.
  const primoFiglio = primoFiglioComeConiuge
    ? figliConDetrazione.reduce((primo, figlio) => (figlio.eta > primo.eta ? figlio : primo))
    : undefined;
  const detrazioneAnnuaPrimoFiglio = Math.max(
    detrazioneAnnuaPerFiglio,
    importoDetrazioneConiuge(redditoComplessivo, paramsConiuge),
  );

  let detrazioneTotale = 0;
  for (const figlio of figliConDetrazione) {
    const detrazioneAnnua =
      figlio === primoFiglio ? detrazioneAnnuaPrimoFiglio : detrazioneAnnuaPerFiglio;
    detrazioneTotale +=
      detrazioneAnnua * quotaCarico(figlio.percentualeCarico) * coefficienteMesi(figlio.mesiCarico);
  }

  return { detrazione: detrazioneTotale, numeroFigli };
}

function calcolaDetrazioneAscendenti(
  redditoComplessivo: number,
  ascendenti: AscendenteACarico[] | undefined,
  cittadinanzaUeSee: boolean,
  params: ParametriDetrazioniFamiliari,
): { detrazione: number; numeroAscendenti: number } {
  if (!ascendenti || ascendenti.length === 0) {
    return { detrazione: 0, numeroAscendenti: 0 };
  }

  const rapporto = Math.max(
    0,
    (params.coefficienteBaseAltri - redditoComplessivo) / params.coefficienteBaseAltri,
  );
  let detrazioneTotale = 0;
  let numeroAscendentiConDetrazione = 0;

  for (const ascendente of ascendenti) {
    if (!ascendente.convivente) continue;
    if (ascendente.redditoAnnuo > params.limiteRedditoCarico) continue;
    if (!detrazioneSpetta(ascendente, cittadinanzaUeSee)) continue;

    numeroAscendentiConDetrazione++;

    // La detrazione è ripartita pro quota tra coloro che ne hanno diritto (art. 12, c. 1, lett. d, TUIR)
    detrazioneTotale +=
      params.importoTeoricoAltri *
      rapporto *
      quotaCarico(ascendente.percentualeCarico) *
      coefficienteMesi(ascendente.mesiCarico);
  }

  return { detrazione: detrazioneTotale, numeroAscendenti: numeroAscendentiConDetrazione };
}

function calcolaCuneoFiscale(
  redditoComplessivoImponibile: number,
  redditoLavoroDipendenteImponibile: number,
  coefficienteGiorni: number,
  quotaEsenteRegime: number,
  params: ParametriCuneoFiscale,
): DettaglioCuneoFiscale {
  // Soglie e fascia percentuale includono la quota esente dei regimi di rientro (L. 207/2024, art. 1, c. 9)
  const redditoComplessivo = redditoComplessivoImponibile + quotaEsenteRegime;
  const redditoLavoroDipendente = redditoLavoroDipendenteImponibile + quotaEsenteRegime;

  if (redditoComplessivo <= params.sogliaIndennita) {
    // La fascia percentuale si individua sul reddito di lavoro dipendente rapportato all'intero
    // anno (L. 207/2024, art. 1, c. 5)
    const redditoAnnualizzato =
      coefficienteGiorni > 0 ? redditoLavoroDipendente / coefficienteGiorni : 0;
    let percentuale = 0;
    for (const fascia of params.percentualiIndennita) {
      if (redditoAnnualizzato <= fascia.limite) {
        percentuale = fascia.percentuale;
        break;
      }
    }

    // La percentuale si applica alla sola quota imponibile (Circ. AdE 4/E/2025, par. 1.2, esempio 3)
    const indennita = redditoLavoroDipendenteImponibile * percentuale;

    return {
      spettaIndennita: true,
      spettaDetrazione: false,
      indennitaEsente: indennita,
      detrazioneAggiuntiva: 0,
      percentualeIndennita: percentuale,
    };
  }

  if (redditoComplessivo <= params.sogliaDetrazione) {
    let detrazione = 0;

    if (redditoComplessivo <= params.sogliaDecalage) {
      detrazione = params.detrazioneBase;
    } else {
      const coefficiente =
        (params.sogliaDetrazione - redditoComplessivo) /
        (params.sogliaDetrazione - params.sogliaDecalage);
      detrazione = params.detrazioneBase * coefficiente;
    }

    // La detrazione è rapportata al periodo di lavoro (L. 207/2024, art. 1, c. 6)
    return {
      spettaIndennita: false,
      spettaDetrazione: true,
      indennitaEsente: 0,
      detrazioneAggiuntiva: Math.max(0, detrazione) * coefficienteGiorni,
    };
  }

  return {
    spettaIndennita: false,
    spettaDetrazione: false,
    indennitaEsente: 0,
    detrazioneAggiuntiva: 0,
  };
}

function calcolaTrattamentoIntegrativo(
  redditoComplessivoImponibile: number,
  irpefLorda: number,
  irpefLordaRedditiLavoro: number,
  detrazioniLavoro: DettaglioDetrazioniLavoro,
  detrazioniAmmesse: number,
  quotaEsenteRegime: number,
  params: ParametriTrattamentoIntegrativo,
): DettaglioTrattamentoIntegrativo {
  // Le soglie includono la quota esente dei regimi di rientro (D.L. 3/2020, art. 3, c. 2; istruzioni 730, rigo C14)
  const redditoComplessivo = redditoComplessivoImponibile + quotaEsenteRegime;

  if (redditoComplessivo > params.sogliaParziale) {
    const soglia = `€${params.sogliaParziale.toLocaleString('it-IT')}`;
    return {
      spetta: false,
      motivoNonSpettanza:
        quotaEsenteRegime > 0
          ? `Reddito complessivo (inclusa la quota esente del regime) superiore a ${soglia}`
          : `Reddito superiore a ${soglia}`,
      importo: 0,
      importoPieno: false,
    };
  }

  if (redditoComplessivo <= params.sogliaPiena) {
    // La riduzione si applica all'importo base, prima del confronto con i minimi
    // (Circ. AdE 2/E/2024, § 1.3).
    const sogliaCapienza = Math.max(
      (detrazioniLavoro.detrazioneTeorica - params.clausolaSalvaguardia) *
        detrazioniLavoro.coefficienteGiorni,
      detrazioniLavoro.minimo ?? 0,
    );

    if (irpefLordaRedditiLavoro > sogliaCapienza) {
      // L'importo è rapportato al periodo di lavoro (art. 1, c. 1, D.L. 3/2020)
      return {
        spetta: true,
        importo: params.importoMassimo * detrazioniLavoro.coefficienteGiorni,
        importoPieno: true,
      };
    } else {
      return {
        spetta: false,
        motivoNonSpettanza: 'IRPEF lorda non supera la soglia di capienza',
        importo: 0,
        importoPieno: false,
      };
    }
  }

  const eccedenzaDetrazioni = detrazioniAmmesse - irpefLorda;

  if (eccedenzaDetrazioni > 0) {
    const importo = Math.min(params.importoMassimo, eccedenzaDetrazioni);
    return {
      spetta: true,
      importo,
      importoPieno: false,
    };
  }

  return {
    spetta: false,
    motivoNonSpettanza: 'Le detrazioni ammesse non superano l’IRPEF lorda',
    importo: 0,
    importoPieno: false,
  };
}

/** Fringe benefit, rimborsi e welfare pagati dal datore, divisi per trattamento fiscale */
function vociBenefit(
  fringeBenefit: DettaglioFringeBenefit,
  rimborsiTrasferta: DettaglioRimborsiTrasferta,
  benefitNonTassati: DettaglioBenefitNonTassati,
  rimborsoAffittoNeoassunto: DettaglioRimborsoAffittoNeoassunto | null,
): VoceEntrata[] {
  const voce = (
    descrizione: string,
    importo: number,
    categoria: CategoriaEntrata,
    destinazione: DestinazioneVoce,
  ): VoceEntrata => ({ descrizione, importo, categoria, pagatore: 'datore', destinazione });

  return [
    voce(
      'Fringe Benefit tassati',
      fringeBenefit.valoreMonetarioImponibile,
      'fringeBenefit',
      'netto',
    ),
    // Le trattenute gravano sulla busta, il valore arriva in buoni, beni o servizi
    voce(
      'Buoni e beni tassati',
      fringeBenefit.valoreInNaturaImponibile,
      'fringeBenefit',
      'buoniServizi',
    ),
    // L'auto aziendale oltre soglia è tassata ma non aumenta il netto
    voce('Auto Aziendale', fringeBenefit.valoreAutoImponibile, 'fringeBenefit', 'inNatura'),
    voce('Fringe Benefit esenti', fringeBenefit.valoreEsente, 'fringeBenefit', 'esente'),
    voce(
      'Rimborsi Trasferta tassati',
      rimborsiTrasferta.rimborsiTassati,
      'rimborsiTrasferta',
      'netto',
    ),
    voce(
      'Rimborsi Trasferta esenti',
      rimborsiTrasferta.totaleEsente,
      'rimborsiTrasferta',
      'esente',
    ),
    // Pagate dall'azienda per il trasfertista: tassate ma non percepite in denaro
    voce(
      "Spese Trasferta pagate dall'azienda",
      rimborsiTrasferta.trasfertista?.speseAzienda ?? 0,
      'rimborsiTrasferta',
      'inNatura',
    ),
    // Buoni pasto oltre il limite giornaliero: tassati, ma percepiti come buoni
    voce('Welfare oltre soglia', benefitNonTassati.totaleTassato, 'welfare', 'buoniServizi'),
    // Versata alla cassa sanitaria: tassata ma non percepita in denaro
    voce(
      'Assistenza sanitaria oltre soglia',
      benefitNonTassati.assistenzaSanitariaTassata,
      'welfare',
      'inNatura',
    ),
    voce('Welfare esente', benefitNonTassati.totaleEsente, 'welfare', 'esente'),
    // Pagato in denaro: la quota esente IRPEF sconta comunque i contributi INPS
    voce(
      'Affitto neoassunto imponibile',
      rimborsoAffittoNeoassunto?.importoImponibile ?? 0,
      'affittoNeoassunto',
      'netto',
    ),
    voce(
      'Affitto neoassunto esente',
      rimborsoAffittoNeoassunto?.importoEsente ?? 0,
      'affittoNeoassunto',
      'esente',
    ),
  ];
}

/** Quote del premio di risultato, prima di conoscere i contributi del lavoratore */
interface QuotePremioRisultato {
  importo: number;
  quotaDenaro: number;
  quotaWelfare: number;
  quotaPrevidenza: number;
  conversioniTassate: number;
  agevolabile: boolean;
  limite: number;
  /** Parte del limite non usata dalle conversioni, disponibile per l'imposta sostitutiva */
  limiteResiduo: number;
  quotaDecontribuita: number;
}

const NESSUN_PREMIO: QuotePremioRisultato = {
  importo: 0,
  quotaDenaro: 0,
  quotaWelfare: 0,
  quotaPrevidenza: 0,
  conversioniTassate: 0,
  agevolabile: false,
  limite: 0,
  limiteResiduo: 0,
  quotaDecontribuita: 0,
};

/**
 * Divide il premio tra denaro e conversioni. Le conversioni in welfare e previdenza (c. 184) sono
 * esenti entro il limite agevolabile, prima il welfare poi la previdenza; oltre il limite sono
 * reddito in natura tassato ordinariamente (Circ. AdE 28/E/2016, par. 1.2). Senza il requisito di
 * reddito dell'anno precedente il premio è tassato per intero come retribuzione ordinaria.
 */
function ripartisciPremioRisultato(
  premio: PremioRisultato | undefined,
  params: ParametriPremioRisultato,
): QuotePremioRisultato {
  const importo = Math.max(0, premio?.importo || 0);
  if (importo <= 0) return NESSUN_PREMIO;

  const welfare = Math.min(importo, Math.max(0, premio?.quotaConvertitaWelfare ?? 0));
  const previdenza = Math.min(
    importo - welfare,
    Math.max(0, premio?.quotaConvertitaPrevidenza ?? 0),
  );
  const quotaDenaro = importo - welfare - previdenza;

  const agevolabile = premio?.redditoAnnoPrecedenteEntroLimite ?? true;
  const limite = agevolabile ? params.limite : 0;
  const quotaWelfare = Math.min(welfare, limite);
  const quotaPrevidenza = Math.min(previdenza, limite - quotaWelfare);

  // La decontribuzione riguarda le sole erogazioni agevolabili (art. 55 D.L. 50/2017, c. 182)
  const quotaDecontribuita =
    agevolabile && premio?.coinvolgimentoParitetico
      ? Math.min(quotaDenaro, params.quotaDecontribuzione)
      : 0;

  return {
    importo,
    quotaDenaro,
    quotaWelfare,
    quotaPrevidenza,
    conversioniTassate: welfare + previdenza - quotaWelfare - quotaPrevidenza,
    agevolabile,
    limite,
    limiteResiduo: limite - quotaWelfare - quotaPrevidenza,
    quotaDecontribuita,
  };
}

/**
 * Imposta sostitutiva sul premio in denaro. Il limite si confronta con il premio al netto dei
 * contributi del lavoratore (Circ. AdE 28/E/2016, par. 1.2); l'eccedenza è reddito di lavoro
 * dipendente a IRPEF ordinaria.
 */
function tassaPremioRisultato(
  quote: QuotePremioRisultato,
  contributiLavoratore: number,
  aliquotaSostitutiva: number,
): Omit<DettaglioPremioRisultato, 'risparmioFiscaleStimato'> | null {
  if (quote.importo <= 0) return null;

  const nettoContributi = Math.max(0, quote.quotaDenaro - contributiLavoratore);
  const imponibileSostitutiva = Math.min(nettoContributi, quote.limiteResiduo);

  return {
    importo: quote.importo,
    quotaDenaro: quote.quotaDenaro,
    quotaWelfare: quote.quotaWelfare,
    quotaPrevidenza: quote.quotaPrevidenza,
    conversioniTassate: quote.conversioniTassate,
    agevolabile: quote.agevolabile,
    limite: quote.limite,
    aliquotaSostitutiva,
    contributiLavoratore,
    quotaDecontribuita: quote.quotaDecontribuita,
    imponibileSostitutiva,
    impostaSostitutiva: imponibileSostitutiva * aliquotaSostitutiva,
    imponibileOrdinario: nettoContributi - imponibileSostitutiva,
  };
}

/** Il premio pagato dal datore, per destinazione, e l'imposta sostitutiva trattenuta */
function vociPremioRisultato(
  premio: Omit<DettaglioPremioRisultato, 'risparmioFiscaleStimato'> | null,
): { entrate: VoceEntrata[]; trattenute: VoceTrattenuta[] } {
  if (!premio) return { entrate: [], trattenute: [] };
  const voce = (
    descrizione: string,
    importo: number,
    destinazione: DestinazioneVoce,
  ): VoceEntrata => ({
    descrizione,
    importo,
    categoria: 'premioRisultato',
    pagatore: 'datore',
    destinazione,
  });

  return {
    entrate: [
      voce('Premio di risultato', premio.quotaDenaro, 'netto'),
      voce('Premio convertito in welfare', premio.quotaWelfare, 'esente'),
      voce('Premio convertito in previdenza', premio.quotaPrevidenza, 'accantonata'),
      // Conversioni oltre il limite: tassate ma non pagate in denaro
      voce('Premio convertito oltre il limite', premio.conversioniTassate, 'inNatura'),
    ],
    trattenute: [
      {
        descrizione: 'Imposta sostitutiva premio',
        importo: premio.impostaSostitutiva,
        categoria: 'impostaSostitutiva',
      },
    ],
  };
}

function calcolaBorsaDiStudio(
  borsa: BorsaDiStudio | undefined,
  params: ParametriGestioneSeparataBorse,
): {
  contributoGSBorsista: number;
  imponibileBorsa: number;
  dettaglio: DettaglioBorsaDiStudio | null;
} {
  const importoLordo = borsa?.importoAnnuo || 0;
  if (importoLordo <= 0) {
    return { contributoGSBorsista: 0, imponibileBorsa: 0, dettaglio: null };
  }
  const contributoTotale = importoLordo * params.aliquotaTotale;
  const contributoGSBorsista = contributoTotale * params.quotaBorsista;
  const contributoGSEnte = contributoTotale * params.quotaEnte;
  const imponibileBorsa = importoLordo - contributoGSBorsista;

  return {
    contributoGSBorsista,
    imponibileBorsa,
    dettaglio: {
      importoLordo,
      aliquotaGestioneSeparata: params.aliquotaTotale,
      contributoGestioneSeparataTotale: contributoTotale,
      contributoGestioneSeparataBorsista: contributoGSBorsista,
      contributoGestioneSeparataEnte: contributoGSEnte,
      imponibileIrpef: imponibileBorsa,
      // nettoAnnuo e nettoMensile vengono calcolati dopo IRPEF/addizionali
      nettoAnnuo: 0,
      nettoMensile: 0,
    },
  };
}

/**
 * Calcola il netto per borsa di studio esente IRPEF (dottorato di ricerca, specializzazione, ecc.)
 * Art. 4 L. 476/1984, Art. 6 co. 6 L. 398/1989. Solo INPS Gestione Separata.
 */
function calcolaBorsaDiStudioContratto(
  input: InputCalcoloStipendio,
  parametri: ParametriFiscali,
): OutputCalcoloStipendio {
  const params = parametri.gestioneSeparataBorse;
  const importoLordo = input.ral;
  const aliquotaGS = input.altraCoperturaPensionistica
    ? params.aliquotaRidotta
    : params.aliquotaTotale;

  const contributoGSTotale = importoLordo * aliquotaGS;
  const contributoGSBorsista = contributoGSTotale * params.quotaBorsista;
  const contributoGSEnte = contributoGSTotale * params.quotaEnte;

  const ripartizione = ripartisci(
    [
      {
        descrizione: 'Importo Borsa',
        importo: importoLordo,
        categoria: 'retribuzione',
        pagatore: 'datore',
        destinazione: 'netto',
      },
      {
        descrizione: 'GS a carico ente (2/3)',
        importo: contributoGSEnte,
        aliquota: aliquotaGS * params.quotaEnte,
        categoria: 'contributiDatore',
        pagatore: 'datore',
        destinazione: 'accantonata',
      },
    ],
    [
      {
        descrizione: 'INPS Gestione Separata (borsista)',
        importo: contributoGSBorsista,
        categoria: 'contributi',
      },
    ],
  );
  const { costoAziendale, totaleTrattenute, totaleBonus, nettoAnnuo, totalePercepito } =
    totali(ripartizione);
  const nettoMensile = nettoAnnuo / 12;
  const bustePaga: DettaglioBustePaga = {
    numeroAggiuntive: 0,
    ordinaria: {
      ...BUSTA_VUOTA,
      lordo: importoLordo / 12,
      contributiInps: contributoGSBorsista / 12,
      netto: nettoMensile,
    },
    aggiuntiva: null,
  };

  // Dettaglio contributi INPS (GS borsista)
  const contributiInps: DettaglioContributiInps = {
    imponibilePrevidenziale: importoLordo,
    aliquotaApplicata: aliquotaGS * params.quotaBorsista,
    contributiBase: contributoGSBorsista,
    contributoAggiuntivo: 0,
    esoneroLavoratriceMadre: 0,
    totaleContributi: contributoGSBorsista,
  };

  // Dettaglio borsa di studio
  const borsaDiStudio: DettaglioBorsaDiStudio = {
    importoLordo,
    aliquotaGestioneSeparata: aliquotaGS,
    contributoGestioneSeparataTotale: contributoGSTotale,
    contributoGestioneSeparataBorsista: contributoGSBorsista,
    contributoGestioneSeparataEnte: contributoGSEnte,
    imponibileIrpef: 0, // Esente IRPEF
    nettoAnnuo,
    nettoMensile,
  };

  // Zero values for all irrelevant output fields
  const zeroFringeBenefit: DettaglioFringeBenefit = {
    valoreTotaleLordo: 0,
    autoAziendale: null,
    trattenutaAutoDipendente: 0,
    sogliaEsenzione: 0,
    sogliaSuperata: false,
    valoreImponibile: 0,
    valoreEsente: 0,
    valoreMonetarioImponibile: 0,
    valoreInNaturaImponibile: 0,
    valoreAutoImponibile: 0,
  };

  const zeroRimborsiTrasferta = calcolaRimborsiTrasferta(undefined, parametri.trasferta);

  const zeroBenefitNonTassati: DettaglioBenefitNonTassati = {
    previdenzaComplementare: 0,
    assistenzaSanitaria: 0,
    assistenzaSanitariaTassata: 0,
    buoniPastoEsenti: 0,
    buoniPastoTassati: 0,
    altriWelfare: 0,
    totaleEsente: 0,
    totaleTassato: 0,
  };

  return {
    ral: importoLordo,
    retribuzioneVariabile: null,
    annoFiscale: parametri.anno,
    mensilita: 12,
    contributiInps,
    fringeBenefit: zeroFringeBenefit,
    rimborsiTrasferta: zeroRimborsiTrasferta,
    benefitNonTassati: zeroBenefitNonTassati,
    rimborsoAffittoNeoassunto: null,
    fondiContrattuali: [],
    fondoPensioneIntegrativo: null,
    assistenzaSanitaria: null,
    regimeImpatriati: null,
    primoImpiego: null,
    borsaDiStudio,
    premioRisultato: null,
    componentiSostitutive: [],
    ripartizione,
    // L'ente versa solo la sua quota di Gestione Separata: niente TFR, INAIL o addizionali
    contributiDatore: {
      aliquotaInps: aliquotaGS * params.quotaEnte,
      contributiInpsLordi: contributoGSEnte,
      esonero: 0,
      decontribuzionePremio: 0,
      aliquotaAddizionaleNaspi: 0,
      addizionaleNaspi: 0,
      tassoInail: 0,
      premioInail: 0,
      baseContributoSolidarieta: 0,
      contributoSolidarieta: 0,
      tfrLordo: 0,
      riduzioneTfr: 0,
    },
    tfr: null,
    costoAziendale,
    irpef: { imponibileIrpef: 0, irpefLorda: 0, dettaglioScaglioni: [] },
    detrazioniLavoro: {
      detrazioneTeorica: 0,
      maggiorazione: 0,
      coefficienteGiorni: 0,
      detrazioneEffettiva: 0,
    },
    detrazioniFamiliari: {
      detrazioneConiuge: 0,
      detrazioneFigli: 0,
      numeroFigliConDetrazione: 0,
      detrazioneAscendenti: 0,
      numeroAscendentiConDetrazione: 0,
      totaleDetrazioniFamiliari: 0,
    },
    cuneoFiscale: {
      spettaIndennita: false,
      spettaDetrazione: false,
      indennitaEsente: 0,
      detrazioneAggiuntiva: 0,
    },
    trattamentoIntegrativo: { spetta: false, importo: 0, importoPieno: false },
    riepilogoDetrazioni: {
      lavoroDipendente: 0,
      carichiFamiliari: 0,
      cuneoFiscale: 0,
      altre: 0,
      totale: 0,
    },
    addizionali: {
      addizionaleRegionale: 0,
      aliquotaRegionale: 0,
      addizionaleComunale: 0,
      aliquotaComunale: 0,
      esenzioneComunaleApplicata: false,
      totaleAddizionali: 0,
    },
    irpefNetta: 0,
    irpefFinale: 0,
    totaleTrattenute,
    totaleBonus,
    nettoAnnuo,
    nettoMensile,
    nettoMensilePercepito: nettoMensile,
    nettoMensilitaAggiuntiva: 0,
    bustePaga,
    aliquotaEffettiva: totaleTrattenute / importoLordo,
    totalePercepito,
  };
}

/** Parametri del calcolo di IRPEF, detrazioni, bonus e addizionali */
interface ContestoImposte {
  /**
   * Reddito di lavoro dipendente al netto di contributi e deduzioni, prima dell'esenzione per il
   * rientro o per il primo impiego. Comprende la quota a imposta sostitutiva di incrementi CCNL e
   * maggiorazioni.
   */
  redditoLavoroDipendenteLordo: number;
  regimeImpatriati: RegimeImpatriati;
  regimeImpatriatiMinorenni: boolean;
  /** Regola dell'esenzione per il primo impiego, solo se spetta */
  regolaPrimoImpiego: ParametriPrimoImpiego | undefined;
  borsaDiStudio: BorsaDiStudio | undefined;
  altriRedditi: number;
  altriRapporti: InputCalcoloStipendio['altriRapporti'];
  altreDetrazioni: number;
  rateDetrazioniFinoAl2021: number;
  oneriDetraibili: NonNullable<InputCalcoloStipendio['oneriDetraibili']>;
  giorniLavorati: number;
  tipoContratto: TipoContratto;
  ragguagliaMinimoDetrazioneLavoro: boolean;
  coniuge: ConiugeACarico | undefined;
  figli: FiglioACarico[] | undefined;
  ascendenti: AscendenteACarico[] | undefined;
  genitoreSolo: boolean;
  cittadinanzaUeSee: boolean;
  regione: string;
  comune: string;
  redditiSostitutiviDiRiferimento: number;
  manceSostitutive: number;
  /** Quota di incrementi CCNL e maggiorazioni tassata con imposta sostitutiva, dopo l'esenzione */
  imponibileSostitutivaRetribuzione: number;
  contribuenteDisabile: boolean;
  altroFamiliareDisabileACarico: InputCalcoloStipendio['altroFamiliareDisabileACarico'];
  /** Nessun reddito oltre a lavoro dipendente, assimilati e pensione */
  soloRedditiDiLavoro: boolean;
}

interface RisultatoImposte {
  dettaglioRegimeImpatriati: DettaglioRegimeImpatriati | null;
  dettaglioPrimoImpiego: DettaglioPrimoImpiego | null;
  borsaCalcolo: ReturnType<typeof calcolaBorsaDiStudio>;
  redditoComplessivo: number;
  irpef: DettaglioIrpef;
  detrazioniLavoro: DettaglioDetrazioniLavoro;
  detrazioniFamiliari: DettaglioDetrazioniFamiliari;
  cuneoFiscale: DettaglioCuneoFiscale;
  trattamentoIntegrativo: DettaglioTrattamentoIntegrativo;
  irpefNetta: number;
  irpefFinale: number;
  addizionali: DettaglioAddizionali;
  riepilogoDetrazioni: RiepilogoDetrazioni;
}

/** Imposte e bonus a partire dal reddito di lavoro dipendente già ridotto delle deduzioni */
function calcolaImposte(ctx: ContestoImposte, parametri: ParametriFiscali): RisultatoImposte {
  const {
    redditoLavoroDipendenteLordo,
    regimeImpatriati,
    regimeImpatriatiMinorenni,
    altriRedditi,
    altriRapporti,
    giorniLavorati,
    tipoContratto,
    ragguagliaMinimoDetrazioneLavoro,
    coniuge,
    figli,
    ascendenti,
    genitoreSolo,
    cittadinanzaUeSee,
    regione,
    comune,
    redditiSostitutiviDiRiferimento,
    manceSostitutive,
    imponibileSostitutivaRetribuzione,
    contribuenteDisabile,
    altroFamiliareDisabileACarico,
    soloRedditiDiLavoro,
  } = ctx;

  // 7b. AGEVOLAZIONI PER IL RIENTRO IN ITALIA E PER IL PRIMO IMPIEGO, NON CUMULABILI
  const dettaglioRegimeImpatriati = calcolaRegimeImpatriati(
    regimeImpatriati,
    redditoLavoroDipendenteLordo,
    regimeImpatriatiMinorenni,
  );
  const dettaglioPrimoImpiego = calcolaPrimoImpiego(
    ctx.regolaPrimoImpiego,
    redditoLavoroDipendenteLordo,
  );
  const esentePrimoImpiego = dettaglioPrimoImpiego?.importoEsente ?? 0;
  const importoEsenteRegime = (dettaglioRegimeImpatriati?.importoEsente ?? 0) + esentePrimoImpiego;
  const redditoLavoroDipendente =
    redditoLavoroDipendenteLordo - importoEsenteRegime - imponibileSostitutivaRetribuzione;

  // 7c. CALCOLO BORSA DI STUDIO (dottorato/post-laurea tassata)
  // INPS Gestione Separata, 1/3 a carico borsista, cumulo IRPEF
  const borsaCalcolo = calcolaBorsaDiStudio(ctx.borsaDiStudio, parametri.gestioneSeparataBorse);

  const redditoLavoroComplessivo =
    redditoLavoroDipendente + (altriRapporti?.redditoImponibile ?? 0);
  const redditoComplessivo = redditoLavoroComplessivo + altriRedditi + borsaCalcolo.imponibileBorsa;
  // Circ. AdE 4/E/2025, §§ 1.1-1.3: cedolare, forfettario e mance a sostitutiva
  // concorrono al reddito di riferimento per le agevolazioni.
  const redditoConSostitutivi = redditoComplessivo + redditiSostitutiviDiRiferimento;
  // La quota esente del primo impiego conta nei requisiti di reddito delle detrazioni
  // (art. 360-octies, c. 4, D.Lgs. 117/2026). Quella dei regimi per il rientro no.
  const redditoDiRiferimento = redditoConSostitutivi + esentePrimoImpiego;

  // 8. CALCOLO IRPEF LORDA
  const irpef = calcolaIrpefLorda(redditoComplessivo, parametri.irpef);

  // 9. CALCOLO DETRAZIONI LAVORO DIPENDENTE
  const detrazioniLavoro = calcolaDetrazioniLavoroDipendente(
    redditoDiRiferimento,
    Math.min(365, giorniLavorati + (altriRapporti?.giorniAggiuntivi ?? 0)),
    tipoContratto === 'determinato' || altriRapporti?.aTempoDeterminato === true,
    ragguagliaMinimoDetrazioneLavoro,
    parametri.detrazioniLavoro,
  );

  // 10. CALCOLO DETRAZIONI CARICHI FAMILIARI
  const figliACarico = (figli ?? []).filter((figlio) =>
    isFiglioACarico(figlio, parametri.detrazioniFamiliari),
  );
  const coniugeACarico =
    coniuge && coniuge.redditoAnnuo <= parametri.detrazioniFamiliari.limiteRedditoCarico
      ? coniuge
      : undefined;
  const spetta = (familiare: Pick<FamiliareACarico, 'residenteEstero'>) =>
    detrazioneSpetta(familiare, cittadinanzaUeSee);
  const detrazioneConiuge = calcolaDetrazioneConiuge(
    redditoDiRiferimento,
    coniugeACarico && spetta(coniugeACarico) ? coniugeACarico : undefined,
    parametri.detrazioneConiuge,
  );
  // Con il coniuge indicato, il contribuente è coniugato e non separato
  const { detrazione: detrazioneFigli, numeroFigli } = calcolaDetrazioneFigli(
    redditoDiRiferimento,
    figliACarico.filter(spetta),
    genitoreSolo && !coniuge,
    parametri.detrazioniFamiliari,
    parametri.detrazioneConiuge,
  );
  const { detrazione: detrazioneAscendenti, numeroAscendenti } = calcolaDetrazioneAscendenti(
    redditoDiRiferimento,
    ascendenti,
    cittadinanzaUeSee,
    parametri.detrazioniFamiliari,
  );

  const detrazioniFamiliari: DettaglioDetrazioniFamiliari = {
    detrazioneConiuge,
    detrazioneFigli,
    numeroFigliConDetrazione: numeroFigli,
    detrazioneAscendenti,
    numeroAscendentiConDetrazione: numeroAscendenti,
    totaleDetrazioniFamiliari: detrazioneConiuge + detrazioneFigli + detrazioneAscendenti,
  };

  // 11. CALCOLO CUNEO FISCALE
  const cuneoFiscale = calcolaCuneoFiscale(
    redditoConSostitutivi,
    redditoLavoroComplessivo + manceSostitutive,
    detrazioniLavoro.coefficienteGiorni,
    importoEsenteRegime,
    parametri.cuneoFiscale,
  );

  // 12. CALCOLO TOTALE DETRAZIONI
  const oneri = calcolaDetrazioniOneri(
    ctx.oneriDetraibili,
    redditoDiRiferimento,
    figliACarico,
    parametri.oneriDetraibili,
  );
  const altreDetrazioni =
    ctx.altreDetrazioni +
    ctx.rateDetrazioniFinoAl2021 +
    (oneri?.dettaglio.detrazioneSpettante ?? 0);
  const detrazioniLavoroEFamiglia =
    detrazioniLavoro.detrazioneEffettiva + detrazioniFamiliari.totaleDetrazioniFamiliari;

  // 13. CALCOLO TRATTAMENTO INTEGRATIVO
  // Le soglie includono la quota esente del regime. IRPEF e detrazioni usano il reddito ridotto.
  // Art. 1, c. 1, D.L. 3/2020: rilevano gli interessi ammessi e le rate di detrazioni fino al 2021.
  const detrazioniAmmesse =
    detrazioniLavoroEFamiglia +
    ctx.rateDetrazioniFinoAl2021 +
    (oneri?.detrazioneMutuiFinoAl2021 ?? 0);
  // La capienza usa l'imposta lorda sui soli redditi di lavoro dipendente e assimilati
  // (artt. 49 e 50 TUIR, inclusa la borsa di studio, art. 50, c. 1, lett. c).
  // Incrementi CCNL e maggiorazioni a sostitutiva rilevano per questa verifica (circ. AdE 2/E/2026).
  const irpefLordaRedditiLavoro = calcolaIrpefLorda(
    redditoLavoroComplessivo +
      borsaCalcolo.imponibileBorsa +
      manceSostitutive +
      imponibileSostitutivaRetribuzione,
    parametri.irpef,
  ).irpefLorda;
  const trattamentoIntegrativo = calcolaTrattamentoIntegrativo(
    redditoConSostitutivi,
    irpef.irpefLorda,
    irpefLordaRedditiLavoro,
    detrazioniLavoro,
    detrazioniAmmesse,
    importoEsenteRegime,
    parametri.trattamentoIntegrativo,
  );

  // IRPEF netta
  const irpefNetta = Math.max(
    0,
    irpef.irpefLorda -
      detrazioniLavoro.detrazioneEffettiva -
      detrazioniFamiliari.totaleDetrazioniFamiliari -
      altreDetrazioni,
  );

  // IRPEF finale
  const irpefFinale = Math.max(0, irpefNetta - cuneoFiscale.detrazioneAggiuntiva);

  // 14. CALCOLO ADDIZIONALI
  const addizionali = calcolaAddizionali(
    {
      redditoComplessivo,
      regione,
      comune,
      figliACarico,
      altriRedditiSogliaAddizionale: redditiSostitutiviDiRiferimento + esentePrimoImpiego,
      irpefDovuta: irpefFinale > 0,
      soloRedditiDiLavoro,
      contribuenteDisabile,
      coniugeACarico,
      altroFamiliareDisabileACarico,
    },
    parametri.addizionali,
  );

  // Riepilogo detrazioni
  const riepilogoDetrazioni: RiepilogoDetrazioni = {
    lavoroDipendente: detrazioniLavoro.detrazioneEffettiva,
    carichiFamiliari: detrazioniFamiliari.totaleDetrazioniFamiliari,
    cuneoFiscale: cuneoFiscale.detrazioneAggiuntiva,
    altre: altreDetrazioni,
    ...(oneri && { oneri: oneri.dettaglio }),
    totale: detrazioniLavoroEFamiglia + cuneoFiscale.detrazioneAggiuntiva + altreDetrazioni,
  };

  return {
    dettaglioRegimeImpatriati,
    dettaglioPrimoImpiego,
    borsaCalcolo,
    redditoComplessivo,
    irpef,
    detrazioniLavoro,
    detrazioniFamiliari,
    cuneoFiscale,
    trattamentoIntegrativo,
    irpefNetta,
    irpefFinale,
    addizionali,
    riepilogoDetrazioni,
  };
}

/** Imposte dovute al netto dei bonus erogati in busta */
function caricoFiscale(imposte: RisultatoImposte): number {
  return (
    imposte.irpefFinale +
    imposte.addizionali.totaleAddizionali -
    imposte.cuneoFiscale.indennitaEsente -
    imposte.trattamentoIntegrativo.importo
  );
}

/** Voci annue da ripartire tra mensilità ordinarie e aggiuntive */
interface ContestoBustePaga {
  ral: number;
  mensilita: number;
  /** Imponibile previdenziale annuo, prima del massimale */
  imponibilePrevidenziale: number;
  contributiInps: number;
  esoneroMadriAnnuo: number;
  esoneroMadriPerAggiuntiva: number;
  /** Contributo annuo al fondo pensione a carico del lavoratore, se ripartito per mensilità */
  fondoPensionePerMensilita: { contributoAnnuo: number; quotaDedotta: number } | null;
  /** Trattenute annue per fondi contrattuali e fondo pensione */
  fondi: number;
  /** Quota del reddito di lavoro dipendente esente per il rientro o per il primo impiego */
  quotaEsenteRegime: number;
  imponibileIrpef: number;
  irpefLorda: number;
  irpefFinale: number;
  addizionali: number;
  bonus: number;
  /** Voci tassate pagate in busta oltre alla RAL e ai bonus */
  altreEntrate: number;
  /** Trattenute diverse da INPS, IRPEF, addizionali e fondi */
  altreTrattenute: number;
  imponibileSostitutivaCcnl: number;
  impostaSostitutivaCcnl: number;
  nettoAnnuo: number;
}

const BUSTA_VUOTA: BustaPaga = {
  lordo: 0,
  contributiInps: 0,
  fondi: 0,
  imponibileIrpef: 0,
  irpefLorda: 0,
  detrazioni: 0,
  irpef: 0,
  addizionali: 0,
  bonus: 0,
  altreEntrate: 0,
  altreTrattenute: 0,
  netto: 0,
};

/**
 * Tredicesima o quattordicesima: stesso lordo e stessa aliquota contributiva delle altre
 * mensilità, IRPEF sugli scaglioni mensili (annui / 12) senza detrazioni, niente addizionali né
 * bonus. Le detrazioni spettano infatti solo sulle dodici mensilità ordinarie, le addizionali
 * sono trattenute a rate sulle mensilità ordinarie e i bonus sono riconosciuti mese per mese.
 */
function calcolaBustaAggiuntiva(
  ctx: ContestoBustePaga,
  lordo: number,
  numeroAggiuntive: number,
  scaglioni: readonly Scaglione[],
): BustaPaga {
  const contributiLordi = ctx.contributiInps + ctx.esoneroMadriAnnuo;
  const aliquotaInps =
    ctx.imponibilePrevidenziale > 0 ? contributiLordi / ctx.imponibilePrevidenziale : 0;
  const contributiInps = lordo * aliquotaInps - ctx.esoneroMadriPerAggiuntiva;

  // Il contributo al fondo pensione grava sulle mensilità aggiuntive solo se ripartito su tutte
  const fondi = ctx.fondoPensionePerMensilita
    ? ctx.fondoPensionePerMensilita.contributoAnnuo / ctx.mensilita
    : 0;
  const deduzione = fondi * (ctx.fondoPensionePerMensilita?.quotaDedotta ?? 0);

  const imponibileIrpef = Math.max(
    0,
    (lordo - contributiInps - deduzione) * (1 - ctx.quotaEsenteRegime) -
      ctx.imponibileSostitutivaCcnl / ctx.mensilita,
  );
  const altreTrattenute = ctx.impostaSostitutivaCcnl / ctx.mensilita;
  const irpefLorda = calcolaIrpefLorda(imponibileIrpef * 12, scaglioni).irpefLorda / 12;

  // Il conguaglio di fine anno restituisce la ritenuta che eccede l'IRPEF dovuta nell'anno:
  // quando le detrazioni azzerano l'imposta, anche la tredicesima ne beneficia
  const irpef = Math.min(irpefLorda, ctx.irpefFinale / numeroAggiuntive);

  return {
    lordo,
    contributiInps,
    fondi,
    imponibileIrpef,
    irpefLorda,
    detrazioni: irpefLorda - irpef,
    irpef,
    addizionali: 0,
    bonus: 0,
    altreEntrate: 0,
    altreTrattenute,
    netto: lordo - contributiInps - fondi - irpef - altreTrattenute,
  };
}

/**
 * Ripartisce le voci annue tra le dodici mensilità ordinarie e le mensilità aggiuntive: la
 * mensilità aggiuntiva è calcolata a sé, la ordinaria riceve il resto, così che
 * 12 × ordinaria + aggiuntive = importo annuo per ogni voce e per il netto.
 */
function calcolaBustePaga(
  ctx: ContestoBustePaga,
  scaglioni: readonly Scaglione[],
): DettaglioBustePaga {
  const numeroAggiuntive = Math.max(0, ctx.mensilita - 12);
  const lordo = ctx.ral / ctx.mensilita;
  const aggiuntiva =
    numeroAggiuntive > 0 ? calcolaBustaAggiuntiva(ctx, lordo, numeroAggiuntive, scaglioni) : null;

  const agg = aggiuntiva ?? BUSTA_VUOTA;
  const residuo = (annuo: number, mensilitaAggiuntiva: number) =>
    (annuo - numeroAggiuntive * mensilitaAggiuntiva) / 12;

  const irpefLorda = residuo(ctx.irpefLorda, agg.irpefLorda);
  const irpef = residuo(ctx.irpefFinale, agg.irpef);
  const ordinaria: BustaPaga = {
    lordo,
    contributiInps: residuo(ctx.contributiInps, agg.contributiInps),
    fondi: residuo(ctx.fondi, agg.fondi),
    imponibileIrpef: residuo(ctx.imponibileIrpef, agg.imponibileIrpef),
    irpefLorda,
    detrazioni: irpefLorda - irpef,
    irpef,
    addizionali: ctx.addizionali / 12,
    bonus: ctx.bonus / 12,
    altreEntrate: ctx.altreEntrate / 12,
    altreTrattenute: residuo(ctx.altreTrattenute, agg.altreTrattenute),
    netto: residuo(ctx.nettoAnnuo, agg.netto),
  };

  return { numeroAggiuntive, ordinaria, aggiuntiva };
}

/** Regole di calcolo comuni a tutti gli anni, applicate ai parametri di un anno fiscale */
export class CalcolatoreStipendio {
  constructor(private readonly parametri: ParametriFiscali) {}

  calcolaStipendioNetto(input: InputCalcoloStipendio): OutputCalcoloStipendio {
    const { parametri } = this;

    // Borsa di studio come contratto: calcolo semplificato (solo GS INPS, esente IRPEF)
    if (input.tipoContratto === 'borsaDiStudio') {
      return calcolaBorsaDiStudioContratto(input, parametri);
    }

    const {
      ral,
      retribuzioneVariabile: variabileInput = 0,
      retribuzioneVariabileUtileTfr: quotaTfrInput = 0,
      mensilita,
      giorniLavorati = 365,
      tipoContratto,
      ragguagliaMinimoDetrazioneLavoro = false,
      aziendaConCigs = false,
      iscrittoPost1996 = true,
      regione,
      comune,
      coniuge,
      figli,
      ascendenti,
      genitoreSolo = false,
      cittadinanzaUeSee = true,
      altriRedditi = 0,
      contribuenteDisabile = false,
      altroFamiliareDisabileACarico,
      altreDetrazioni = 0,
      oneriDetraibili = [],
      fringeBenefit: fringeBenefitInput,
      haFigliACarico = false,
      rimborsiTrasferta: rimborsiTrasfertaInput,
      benefitNonTassati: benefitNonTassatiInput,
      rimborsoAffittoNeoassunto: rimborsoAffittoNeoassuntoInput,
      regimeImpatriati,
      regimeImpatriatiMinorenni = false,
      borsaDiStudio: borsaDiStudioInput,
      altriRapporti,
    } = input;
    const retribuzioneVariabile = Number.isFinite(variabileInput) ? Math.max(0, variabileInput) : 0;
    const quotaUtileTfr = Number.isFinite(quotaTfrInput)
      ? Math.max(0, Math.min(quotaTfrInput, retribuzioneVariabile))
      : 0;

    // 1. CALCOLO FRINGE BENEFIT
    // Contano solo i figli entro il limite di reddito dell'art. 12, c. 2, TUIR
    const haFigliPerFringeBenefit =
      haFigliACarico ||
      (figli ?? []).some((figlio) => isFiglioACarico(figlio, parametri.detrazioniFamiliari));
    const fringeBenefit = calcolaFringeBenefit(
      fringeBenefitInput,
      haFigliPerFringeBenefit,
      input.under31 ?? false,
      parametri,
    );

    // 2. CALCOLO RIMBORSI TRASFERTA
    const rimborsiTrasferta = calcolaRimborsiTrasferta(rimborsiTrasfertaInput, parametri.trasferta);

    // 3. CALCOLO FONDI CONTRATTUALI, PREVIDENZA COMPLEMENTARE E ASSISTENZA SANITARIA
    // Il contributo welfare al fondo pensione condivide il plafond della previdenza complementare;
    // l'assistenza sanitaria welfare condivide il limite di esenzione con i fondi sanitari
    const fondi = calcolaFondi(
      {
        ...input,
        contributoWelfare: benefitNonTassatiInput?.previdenzaComplementare ?? 0,
        assistenzaSanitariaWelfare: benefitNonTassatiInput?.assistenzaSanitaria ?? 0,
        mensilita,
      },
      parametri.fondi,
    );

    // 3b. CALCOLO BENEFIT NON TASSATI
    const benefitNonTassati = calcolaBenefitNonTassati(
      benefitNonTassatiInput,
      fondi.assistenzaSanitariaWelfareEsente,
      parametri.buoniPasto,
    );

    // 3c. PREMIO DI RISULTATO: quota in denaro e conversioni in welfare e previdenza
    const quotePremio = ripartisciPremioRisultato(input.premioRisultato, parametri.premioRisultato);

    // 3d. CALCOLO RIMBORSO AFFITTO NEOASSUNTI 2025
    const rimborsoAffittoNeoassunto = calcolaRimborsoAffittoNeoassunto(
      rimborsoAffittoNeoassuntoInput,
      parametri.rimborsoAffittoNeoassunto,
    );
    const componenti = calcolaQuoteComponentiSostitutive(
      ral,
      retribuzioneVariabile,
      input.componentiSostitutive,
      parametri.componentiSostitutive,
    );
    const manceOrdinarie = componenti.mance - componenti.manceAgevolate;

    // 4. CALCOLO IMPONIBILE PREVIDENZIALE
    // Il premio in denaro e le conversioni oltre il limite sono imponibili per lavoratore e datore.
    // Il rimborso affitto ai neoassunti entra per intero: la non concorrenza al reddito vale
    // solo ai fini fiscali (art. 1, c. 386, L. 207/2024)
    const imponibilePrevidenziale =
      ral +
      retribuzioneVariabile +
      componenti.maggiorazioniTurni +
      manceOrdinarie +
      fringeBenefit.valoreImponibile +
      rimborsiTrasferta.totaleTassato +
      benefitNonTassati.totaleTassato +
      quotePremio.quotaDenaro +
      quotePremio.conversioniTassate +
      (rimborsoAffittoNeoassunto?.importo ?? 0);

    // 5. CALCOLO CONTRIBUTI INPS
    // Il lavoratore non versa contributi sulla quota decontribuita del premio (art. 55 D.L. 50/2017)
    const agevolazioneMadre = agevolazioneLavoratriceMadre(input, parametri.lavoratriceMadre);
    const contributi = (imponibile: number, quotaDecontribuita = 0) => {
      const dettaglio = calcolaContributiInps(
        imponibile - quotaDecontribuita,
        tipoContratto,
        aziendaConCigs,
        iscrittoPost1996,
        parametri.contributiInps,
      );
      if (agevolazioneMadre?.tipo !== 'esonero' || imponibile <= 0) {
        return { dettaglio, esoneroPerAggiuntiva: 0 };
      }

      // L'esonero vale sulla quota IVS, incluso l'1% aggiuntivo. La quota CIGS resta dovuta.
      const cigs =
        aziendaConCigs && tipoContratto !== 'apprendistato'
          ? dettaglio.imponibilePrevidenziale * parametri.contributiInps.quotaCigs
          : 0;
      const ivs = dettaglio.totaleContributi - cigs;
      const ivsPerAggiuntiva = (ivs / imponibile) * (ral / mensilita);
      const esonero = calcolaEsoneroMadri(
        ivs,
        ivsPerAggiuntiva,
        Math.max(0, mensilita - 12),
        agevolazioneMadre.mesiSpettanti,
        parametri.lavoratriceMadre.tettoEsoneroMensile,
      );
      dettaglio.esoneroLavoratriceMadre = esonero.totale;
      dettaglio.totaleContributi = Math.max(0, dettaglio.totaleContributi - esonero.totale);
      return { dettaglio, esoneroPerAggiuntiva: esonero.perAggiuntiva };
    };
    const { dettaglio: contributiInps, esoneroPerAggiuntiva } = contributi(
      imponibilePrevidenziale,
      quotePremio.quotaDecontribuita,
    );

    // 5b. IMPOSTA SOSTITUTIVA SUL PREMIO DI RISULTATO
    // I contributi sul premio in denaro sono quelli marginali, aggiunti dal premio agli altri redditi
    const baseSenzaPremio = imponibilePrevidenziale - quotePremio.quotaDenaro;
    const contributiSenzaPremio =
      quotePremio.quotaDenaro > 0
        ? contributi(baseSenzaPremio).dettaglio.totaleContributi
        : contributiInps.totaleContributi;
    const contributiPremio = contributiInps.totaleContributi - contributiSenzaPremio;
    const premioRisultato = tassaPremioRisultato(
      quotePremio,
      contributiPremio,
      parametri.premioRisultato.aliquotaSostitutiva,
    );
    const imponibileSostitutivaPremio = premioRisultato?.imponibileSostitutiva ?? 0;

    // 7. CALCOLO IMPONIBILE IRPEF
    // I contributi datore, EBITEMP e welfare al fondo pensione sono reddito per il dipendente (Art. 51 TUIR)
    // ma è deducibile entro il plafond (Art. 10 TUIR): effetto netto zero se entro il limite.
    // I contributi sanitari del datore oltre €3.615,20 sono reddito imponibile IRPEF, non INPS.
    // La quota esente del rimborso affitto ai neoassunti è nell'imponibile INPS ma non IRPEF
    // Le mance agevolate sono già fuori dall'imponibile previdenziale; l'eccedenza è inclusa.
    // Incrementi CCNL e maggiorazioni restano inclusi: la quota a imposta sostitutiva si separa
    // dopo l'esenzione per il rientro o per il primo impiego.
    const redditoLavoroDipendenteLordo =
      imponibilePrevidenziale +
      fondi.redditoFondoPensione +
      fondi.redditoAssistenzaSanitaria -
      (rimborsoAffittoNeoassunto?.importoEsente ?? 0) -
      contributiInps.totaleContributi -
      fondi.deduzione -
      imponibileSostitutivaPremio;

    // 7a. COMPONENTI CON IMPOSTA SOSTITUTIVA
    const regimeRientro = normalizzaRegimeImpatriati(regimeImpatriati);
    const primoImpiego = regolaPrimoImpiego(input, regimeRientro, parametri.primoImpiego);
    const esenzione =
      calcolaRegimeImpatriati(
        regimeRientro,
        redditoLavoroDipendenteLordo,
        regimeImpatriatiMinorenni,
      ) ?? calcolaPrimoImpiego(primoImpiego, redditoLavoroDipendenteLordo);
    const quotaEsenteRegime =
      esenzione && redditoLavoroDipendenteLordo > 0
        ? esenzione.importoEsente / redditoLavoroDipendenteLordo
        : 0;

    // Attribuisce i contributi marginali una sola volta, tenendo conto di soglie e massimale.
    const baseSenzaTurni = baseSenzaPremio - componenti.maggiorazioniTurni;
    const contributiSenzaTurni =
      componenti.maggiorazioniTurni > 0
        ? contributi(baseSenzaTurni).dettaglio.totaleContributi
        : contributiSenzaPremio;
    const baseSenzaIncrementi = baseSenzaTurni - componenti.incrementiCcnl;
    const contributiSenzaIncrementi =
      componenti.incrementiCcnl > 0
        ? contributi(baseSenzaIncrementi).dettaglio.totaleContributi
        : contributiSenzaTurni;
    const contributiMance =
      manceOrdinarie > 0
        ? contributiSenzaIncrementi -
          contributi(baseSenzaIncrementi - manceOrdinarie).dettaglio.totaleContributi
        : 0;
    const incrementiCcnl = dettaglioComponenteSostitutiva(
      'Incrementi da rinnovi CCNL',
      componenti.incrementiCcnl,
      contributiSenzaTurni - contributiSenzaIncrementi,
      componenti.aliquotaCcnl,
      Infinity,
      quotaEsenteRegime,
    );
    const maggiorazioniTurni = dettaglioComponenteSostitutiva(
      'Lavoro notturno, festivo e a turni',
      componenti.maggiorazioniTurni,
      contributiSenzaPremio - contributiSenzaTurni,
      componenti.aliquotaTurni,
      componenti.limiteTurni,
      quotaEsenteRegime,
    );
    const mance = dettaglioComponenteSostitutiva(
      'Mance',
      componenti.mance,
      contributiMance,
      componenti.aliquotaMance,
      componenti.manceAgevolate,
    );
    const componentiSostitutive = [incrementiCcnl, maggiorazioniTurni, mance].filter(
      (voce) => voce.lordo > 0,
    );
    const imponibileSostitutivaRetribuzione =
      incrementiCcnl.imponibileSostitutiva + maggiorazioniTurni.imponibileSostitutiva;

    const importoPositivo = (valore = 0) => (Number.isFinite(valore) && valore > 0 ? valore : 0);
    const manceSostitutive =
      componenti.manceAgevolate + importoPositivo(input.redditiSostitutivi?.mance);
    const redditoForfettario = importoPositivo(input.redditiSostitutivi?.regimeForfettario);
    const redditiSostitutiviDiRiferimento =
      importoPositivo(input.redditiSostitutivi?.cedolareSecca) +
      redditoForfettario +
      manceSostitutive +
      importoPositivo(input.altriRedditiSogliaAddizionale);

    // Altri rapporti, borsa e mance restano redditi di lavoro. Il campo precedente per i redditi
    // a sostitutiva non distingue le mance, quindi esclude le esenzioni riservate.
    const soloRedditiDiLavoro =
      importoPositivo(altriRedditi) === 0 &&
      importoPositivo(input.redditiSostitutivi?.cedolareSecca) === 0 &&
      redditoForfettario === 0 &&
      importoPositivo(input.altriRedditiSogliaAddizionale) === 0;

    // La soglia del Bonus mamme somma i redditi da lavoro, compresi quelli a sostitutiva
    // (circ. INPS 106/2026, § 2).
    const redditoLavoroBonusMamme =
      redditoLavoroDipendenteLordo +
      imponibileSostitutivaPremio +
      manceSostitutive +
      redditoForfettario +
      (input.lavoratriceMadre?.altriRedditiLavoro ?? 0);
    const bonusMamme =
      agevolazioneMadre?.tipo === 'bonus' &&
      spettaBonusMamme(redditoLavoroBonusMamme, agevolazioneMadre.sogliaReddito)
        ? agevolazioneMadre.importo
        : 0;

    // 7b-14. REGIME DI RIENTRO, BORSA DI STUDIO, IRPEF, DETRAZIONI, BONUS E ADDIZIONALI
    const contestoImposte: ContestoImposte = {
      redditoLavoroDipendenteLordo,
      regimeImpatriati: regimeRientro,
      regimeImpatriatiMinorenni,
      regolaPrimoImpiego: primoImpiego,
      borsaDiStudio: borsaDiStudioInput,
      altriRedditi,
      altriRapporti:
        altriRapporti && altriRapporti.redditoImponibile > 0 ? altriRapporti : undefined,
      altreDetrazioni,
      rateDetrazioniFinoAl2021: importoPositivo(input.rateDetrazioniFinoAl2021),
      oneriDetraibili,
      giorniLavorati,
      tipoContratto,
      ragguagliaMinimoDetrazioneLavoro,
      coniuge,
      figli,
      ascendenti,
      genitoreSolo,
      cittadinanzaUeSee,
      regione,
      comune,
      redditiSostitutiviDiRiferimento,
      manceSostitutive,
      imponibileSostitutivaRetribuzione,
      contribuenteDisabile,
      altroFamiliareDisabileACarico,
      soloRedditiDiLavoro,
    };
    const imposte = calcolaImposte(contestoImposte, parametri);
    const {
      dettaglioRegimeImpatriati,
      dettaglioPrimoImpiego,
      borsaCalcolo,
      redditoComplessivo,
      irpef,
      detrazioniLavoro,
      detrazioniFamiliari,
      cuneoFiscale,
      trattamentoIntegrativo,
      irpefNetta,
      irpefFinale,
      addizionali,
      riepilogoDetrazioni,
    } = imposte;

    // 15. DETTAGLIO FONDI
    // Il risparmio fiscale delle deduzioni è la differenza di carico fiscale (IRPEF, addizionali,
    // bonus) tra il calcolo senza e con le deduzioni, non una stima all'aliquota marginale
    const risparmioFiscaleDeduzioni =
      fondi.deduzione > 0
        ? caricoFiscale(
            calcolaImposte(
              {
                ...contestoImposte,
                redditoLavoroDipendenteLordo: redditoLavoroDipendenteLordo + fondi.deduzione,
              },
              parametri,
            ),
          ) - caricoFiscale(imposte)
        : 0;
    const { fondiContrattuali, fondoPensioneIntegrativo } = dettagliFondi(
      fondi,
      risparmioFiscaleDeduzioni,
    );

    // 15b. RISPARMIO DEL PREMIO DETASSATO
    // Carico fiscale con l'imponibile a imposta sostitutiva tassato ordinariamente, meno quello
    // effettivo e meno l'imposta sostitutiva pagata
    const dettaglioPremioRisultato: DettaglioPremioRisultato | null = premioRisultato && {
      ...premioRisultato,
      risparmioFiscaleStimato:
        imponibileSostitutivaPremio > 0
          ? caricoFiscale(
              calcolaImposte(
                {
                  ...contestoImposte,
                  redditoLavoroDipendenteLordo:
                    redditoLavoroDipendenteLordo + imponibileSostitutivaPremio,
                },
                parametri,
              ),
            ) -
            caricoFiscale(imposte) -
            premioRisultato.impostaSostitutiva
          : 0,
    };
    const vociPremio = vociPremioRisultato(premioRisultato);

    // 16. RIPARTIZIONE
    // Costo aziendale, trattenute, bonus, netto e percepito sono somme di queste voci.
    // Il contributo di solidarietà grava anche sull'assistenza sanitaria pagata come welfare e
    // sul premio versato alla previdenza complementare (art. 16 D.Lgs. 252/2005)
    const costiDatore = calcolaCostiDatore(
      {
        ral,
        indennitaUtileTfr: rimborsiTrasferta.trasfertista?.indennita ?? 0,
        retribuzioneVariabileUtileTfr: quotaUtileTfr,
        tipoContratto,
        aziendaConCigs,
        isDirigente: fondi.isDirigente,
        imponibilePrevidenziale,
        imponibileEntroMassimale: entroMassimale(
          imponibilePrevidenziale,
          iscrittoPost1996,
          parametri.contributiInps.massimale,
        ),
        baseContributoSolidarieta: fondi.baseContributoSolidarieta + quotePremio.quotaPrevidenza,
        quotaPremioDecontribuita: quotePremio.quotaDecontribuita,
        opzioni: input.opzioniDatore,
      },
      parametri.datore,
    );
    const entrate: VoceEntrata[] = [
      {
        descrizione: incrementiCcnl.lordo > 0 ? 'RAL al netto degli incrementi CCNL' : 'RAL',
        importo: ral - incrementiCcnl.lordo,
        categoria: 'retribuzione',
        pagatore: 'datore',
        destinazione: 'netto',
      },
      {
        descrizione: incrementiCcnl.descrizione,
        importo: incrementiCcnl.lordo,
        categoria: 'retribuzione',
        pagatore: 'datore',
        destinazione: 'netto',
      },
      {
        descrizione: 'Retribuzione variabile',
        importo: retribuzioneVariabile,
        categoria: 'retribuzioneVariabile',
        pagatore: 'datore',
        destinazione: 'netto',
      },
      {
        descrizione: maggiorazioniTurni.descrizione,
        importo: maggiorazioniTurni.lordo,
        categoria: 'componentiSostitutive',
        pagatore: 'datore',
        destinazione: 'netto',
      },
      {
        descrizione: mance.descrizione,
        importo: mance.lordo,
        categoria: 'componentiSostitutive',
        pagatore: 'clienti',
        destinazione: 'netto',
      },
      ...costiDatore.entrate,
      ...fondi.entrate,
      ...vociBenefit(
        fringeBenefit,
        rimborsiTrasferta,
        benefitNonTassati,
        rimborsoAffittoNeoassunto,
      ),
      ...vociPremio.entrate,
      {
        descrizione: 'Borsa di Studio',
        importo: borsaCalcolo.dettaglio?.importoLordo ?? 0,
        categoria: 'borsaDiStudio',
        pagatore: 'ente',
        destinazione: 'netto',
      },
      {
        descrizione: 'Indennità Cuneo Fiscale',
        importo: cuneoFiscale.indennitaEsente,
        categoria: 'bonus',
        pagatore: 'stato',
        destinazione: 'netto',
      },
      {
        descrizione: 'Trattamento Integrativo',
        importo: trattamentoIntegrativo.importo,
        categoria: 'bonus',
        pagatore: 'stato',
        destinazione: 'netto',
      },
      {
        descrizione: VOCE_BONUS_MAMME,
        importo: bonusMamme,
        categoria: 'bonus',
        pagatore: 'stato',
        destinazione: 'esente',
      },
      {
        descrizione: VOCE_TURISMO,
        importo: componenti.bonusTurismo,
        categoria: 'bonus',
        pagatore: 'stato',
        destinazione: 'netto',
      },
    ];
    const trattenute: VoceTrattenuta[] = [
      {
        descrizione: VOCE_CONTRIBUTI_INPS,
        importo: contributiInps.totaleContributi,
        categoria: 'contributi',
      },
      {
        descrizione: 'INPS Gestione Separata (borsista)',
        importo: borsaCalcolo.contributoGSBorsista,
        categoria: 'contributi',
      },
      { descrizione: 'IRPEF', importo: irpefFinale, categoria: 'irpef' },
      ...vociPremio.trattenute,
      ...componentiSostitutive.map(
        (voce): VoceTrattenuta => ({
          descrizione: `Imposta sostitutiva · ${voce.descrizione}`,
          importo: voce.impostaSostitutiva,
          categoria: 'impostaSostitutiva',
        }),
      ),
      {
        descrizione: 'Addizionale Regionale',
        importo: addizionali.addizionaleRegionale,
        categoria: 'addizionali',
      },
      {
        descrizione: 'Addizionale Comunale',
        importo: addizionali.addizionaleComunale,
        categoria: 'addizionali',
      },
      ...fondi.trattenute,
      // Il dipendente paga l'uso privato dell'auto aziendale dal netto
      {
        descrizione: 'Trattenuta Auto Aziendale',
        importo: fringeBenefit.trattenutaAutoDipendente,
        categoria: 'autoAziendale',
      },
    ];
    const ripartizione = ripartisci(entrate, trattenute);
    const { costoAziendale, totaleTrattenute, totaleBonus, nettoAnnuo, totalePercepito } =
      totali(ripartizione);

    // 17. TFR NETTO (stima alla cessazione, fuori dal netto annuo)
    // Con più di un anno di servizio la cessazione cade in un anno successivo
    const scaglioniCessazione =
      (input.tfr?.anniServizio ?? 1) > 1
        ? (parametri.irpefAnniSuccessivi ?? parametri.irpef)
        : parametri.irpef;
    const tfr = calcolaTfr(
      {
        quotaAnnua: costiDatore.dettaglio.tfrLordo - costiDatore.dettaglio.riduzioneTfr,
        opzioni: input.tfr,
        irpefLorda: (imponibile) => calcolaIrpefLorda(imponibile, scaglioniCessazione).irpefLorda,
      },
      parametri.tfr,
    );

    // Calcolo netto annuo borsa di studio (se presente)
    // Il netto borsa = importo lordo − contributo GS borsista − quota IRPEF/addizionali sulla borsa
    // La quota IRPEF/addizionali è proporzionale: (imponibileBorsa / redditoComplessivo) × (irpefFinale + addizionali)
    let dettaglioBorsaDiStudio: DettaglioBorsaDiStudio | null = null;
    if (borsaCalcolo.dettaglio) {
      const quotaBorsaSuComplessivo =
        redditoComplessivo > 0 ? borsaCalcolo.imponibileBorsa / redditoComplessivo : 0;
      const irpefBorsa = (irpefFinale + addizionali.totaleAddizionali) * quotaBorsaSuComplessivo;
      const nettoBorsaAnnuo =
        borsaCalcolo.dettaglio.importoLordo - borsaCalcolo.contributoGSBorsista - irpefBorsa;

      dettaglioBorsaDiStudio = {
        ...borsaCalcolo.dettaglio,
        nettoAnnuo: nettoBorsaAnnuo,
        nettoMensile: nettoBorsaAnnuo / 12,
      };
    }

    // 18. MENSILITÀ ORDINARIA, TREDICESIMA E QUATTORDICESIMA
    // Il confronto senza il variabile isola il suo effetto annuo, incluse le variazioni di
    // scaglione, detrazioni e bonus.
    const senzaVariabile =
      retribuzioneVariabile > 0
        ? this.calcolaStipendioNetto({ ...input, retribuzioneVariabile: 0 })
        : null;
    const fondoPensione = fondi.fondoPensioneIntegrativo;
    const bustePaga =
      senzaVariabile?.bustePaga ??
      calcolaBustePaga(
        {
          ral,
          mensilita,
          imponibilePrevidenziale,
          contributiInps: contributiInps.totaleContributi,
          esoneroMadriAnnuo: contributiInps.esoneroLavoratriceMadre,
          esoneroMadriPerAggiuntiva: esoneroPerAggiuntiva,
          fondoPensionePerMensilita:
            fondoPensione && input.fondoPensioneIntegrativo?.ripartizionePerMensilita
              ? {
                  contributoAnnuo: fondoPensione.contributoLavoratoreAnnuo,
                  quotaDedotta:
                    fondoPensione.totaleContributi > 0
                      ? fondoPensione.deduzioneEffettiva / fondoPensione.totaleContributi
                      : 0,
                }
              : null,
          fondi: somma(ripartizione.trattenute.filter((voce) => voce.categoria === 'fondi')),
          quotaEsenteRegime,
          imponibileIrpef: irpef.imponibileIrpef,
          irpefLorda: irpef.irpefLorda,
          irpefFinale,
          addizionali: addizionali.totaleAddizionali,
          bonus: totaleBonus,
          altreEntrate: somma(
            ripartizione.entrate.filter(
              (voce) =>
                voce.destinazione === 'netto' &&
                voce.categoria !== 'retribuzione' &&
                voce.categoria !== 'bonus',
            ),
          ),
          altreTrattenute: somma(
            ripartizione.trattenute.filter(
              (voce) =>
                voce.categoria === 'autoAziendale' ||
                voce.categoria === 'impostaSostitutiva' ||
                (voce.categoria === 'contributi' && voce.descrizione !== VOCE_CONTRIBUTI_INPS),
            ),
          ),
          imponibileSostitutivaCcnl: incrementiCcnl.imponibileSostitutiva,
          impostaSostitutivaCcnl: incrementiCcnl.impostaSostitutiva,
          nettoAnnuo,
        },
        parametri.irpef,
      );

    // Stipendio netto mensile: la mensilità ordinaria
    const nettoMensile = bustePaga.ordinaria.netto;

    // Il percepito mensile aggiunge al netto le entrate percepite a parte, ripartite su 12 mesi.
    // I fringe benefit restano fuori perché quelli esenti includono il valore dell'auto aziendale.
    const percepitiAParte = somma(
      ripartizione.entrate.filter(
        (voce) => percepitaAParte(voce) && voce.categoria !== 'fringeBenefit',
      ),
    );
    const nettoMensilePercepito = nettoMensile + percepitiAParte / 12;

    // Aliquota effettiva: la trattenuta auto paga un servizio, non è un'imposta
    const aliquotaEffettiva =
      (totaleTrattenute - fringeBenefit.trattenutaAutoDipendente - totaleBonus) /
      (ral + retribuzioneVariabile + maggiorazioniTurni.lordo + mance.lordo);

    return {
      ral,
      retribuzioneVariabile: senzaVariabile && {
        lordo: retribuzioneVariabile,
        nettoStimato: nettoAnnuo - senzaVariabile.nettoAnnuo,
        quotaUtileTfr,
      },
      annoFiscale: parametri.anno,
      mensilita,
      contributiInps,
      fringeBenefit,
      rimborsiTrasferta,
      benefitNonTassati,
      rimborsoAffittoNeoassunto,
      fondiContrattuali,
      fondoPensioneIntegrativo,
      assistenzaSanitaria: fondi.assistenzaSanitaria,
      regimeImpatriati: dettaglioRegimeImpatriati,
      primoImpiego: dettaglioPrimoImpiego,
      borsaDiStudio: dettaglioBorsaDiStudio,
      premioRisultato: dettaglioPremioRisultato,
      componentiSostitutive,
      ripartizione,
      contributiDatore: costiDatore.dettaglio,
      tfr,
      costoAziendale,
      irpef,
      detrazioniLavoro,
      detrazioniFamiliari,
      cuneoFiscale,
      trattamentoIntegrativo,
      riepilogoDetrazioni,
      addizionali,
      irpefNetta,
      irpefFinale,
      totaleTrattenute,
      totaleBonus,
      nettoAnnuo,
      nettoMensile,
      nettoMensilePercepito,
      nettoMensilitaAggiuntiva: bustePaga.aggiuntiva?.netto ?? 0,
      bustePaga,
      aliquotaEffettiva,
      totalePercepito,
    };
  }
}
