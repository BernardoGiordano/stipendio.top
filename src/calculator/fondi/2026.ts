import type { FondoContrattuale, ParametriFondi, PresetFondoPensione } from './fondi';

/** Retribuzione convenzionale Fondo Mario Negri 2026 */
export const CONVENZIONALE_NEGRI = 59_224.54;
/** Retribuzione convenzionale FASDAC 2026 */
const CONVENZIONALE_FASDAC = 45_940;
/** Premio annuo Long Term Care compreso nel contributo azienda FASDAC */
const PREMIO_LTC_FASDAC = 206.6;
/** Contributo azienda FASI per il dirigente in servizio */
const CONTRIBUTO_AZIENDA_FASI = 2_180;
/**
 * Contributo azienda FASI per l'assistenza ai dirigenti pensionati (art. G del Regolamento),
 * dovuto per ogni dirigente in forza. Importo della circolare FASI 2023.
 */
const QUOTA_PENSIONATI_FASI = 1_600;

const FONDI_CONTRATTUALI: readonly FondoContrattuale[] = [
  // CCNL Terziario Confcommercio, dipendenti e quadri; CCNL Turismo
  {
    id: 'fondoEst',
    nome: 'Fondo EST',
    gruppo: 'commercio',
    dirigente: false,
    descrizione: 'Assistenza sanitaria integrativa per i dipendenti del CCNL Commercio.',
    contributoLavoratore: 24,
    calcoloContributo: '2 euro/mese',
    contributoDatore: 156,
    calcoloContributoDatore: '13 euro/mese dal 1° aprile 2025',
    trattamento: 'assistenzaSanitaria',
  },
  {
    id: 'sanimpresa',
    nome: 'Sanimpresa (Lazio)',
    gruppo: 'commercio',
    dirigente: false,
    descrizione:
      'Assistenza sanitaria integrativa territoriale per i dipendenti del CCNL Terziario nel Lazio, in aggiunta al Fondo EST.',
    contributoLavoratore: 0,
    contributoDatore: 168,
    calcoloContributoDatore: '14 euro/mese dal 1° gennaio 2025',
    trattamento: 'assistenzaSanitaria',
  },
  {
    id: 'fondoFast',
    nome: 'Fondo Fast',
    gruppo: 'commercio',
    dirigente: false,
    descrizione:
      'Assistenza sanitaria integrativa per i dipendenti del CCNL Turismo (Federalberghi, Faita).',
    contributoLavoratore: 24,
    calcoloContributo: '2 euro/mese',
    contributoDatore: 120,
    calcoloContributoDatore: '10 euro/mese',
    trattamento: 'assistenzaSanitaria',
  },
  {
    id: 'quas',
    nome: 'Quas',
    gruppo: 'commercio',
    dirigente: false,
    descrizione: 'Cassa di assistenza sanitaria dei quadri del CCNL Terziario (art. 105).',
    contributoLavoratore: 56,
    contributoDatore: 390,
    calcoloContributoDatore: 'dal 1° gennaio 2026 (370 euro nel 2025)',
    trattamento: 'assistenzaSanitaria',
    note: 'Alla prima iscrizione l’azienda versa anche 340 euro una tantum, non calcolati.',
  },
  {
    id: 'quadrifor',
    nome: 'Quadrifor',
    gruppo: 'commercio',
    dirigente: false,
    descrizione: 'Istituto bilaterale per la formazione dei quadri del CCNL Terziario (art. 109).',
    contributoLavoratore: 25,
    contributoDatore: 50,
    trattamento: 'nonDeducibile',
  },
  // CCNL Dirigenti Terziario Confcommercio-Manageritalia, rinnovo 5 novembre 2025
  {
    id: 'fondoMarioNegri',
    nome: 'Fondo Mario Negri',
    gruppo: 'dirigentiTerziario',
    dirigente: true,
    descrizione: 'Previdenza complementare obbligatoria.',
    contributoLavoratore: 1_184.49,
    calcoloContributo: '2% di 59.224,54 euro',
    contributoDatore: 0.1538 * CONVENZIONALE_NEGRI,
    calcoloContributoDatore: '12,86% ordinario + 2,52% integrativo di 59.224,54 euro',
    trattamento: 'deducibileSenzaLimite',
  },
  {
    id: 'fondoPastore',
    nome: 'Fondo Antonio Pastore',
    gruppo: 'dirigentiTerziario',
    dirigente: true,
    descrizione: 'Fondo assicurativo-previdenziale integrativo obbligatorio.',
    contributoLavoratore: 464.81,
    contributoDatore: 4_856.45,
    trattamento: 'nonDeducibile',
  },
  {
    id: 'cfmt',
    nome: 'CFMT',
    gruppo: 'dirigentiTerziario',
    dirigente: true,
    descrizione: 'Contributo per formazione e aggiornamento professionale.',
    contributoLavoratore: 166,
    calcoloContributo: '148 formazione + 18 piattaforma welfare',
    contributoDatore: 276,
    calcoloContributoDatore: '258 formazione + 18 piattaforma welfare',
    trattamento: 'nonDeducibile',
  },
  {
    id: 'fasdac',
    nome: 'FASDAC',
    gruppo: 'dirigentiTerziario',
    dirigente: true,
    descrizione: 'Assistenza sanitaria integrativa (Fondo Mario Besusso).',
    contributoLavoratore: 859.08,
    calcoloContributo: '1,87% di 45.940 euro',
    contributoDatore: 0.0807 * CONVENZIONALE_FASDAC,
    calcoloContributoDatore:
      '5,29% dirigenti in servizio + 2,78% gestione pensionati di 45.940 euro',
    // La gestione pensionati e il premio LTC non concorrono al limite del dirigente
    contributoDatoreSolidale: 0.0278 * CONVENZIONALE_FASDAC + PREMIO_LTC_FASDAC,
    trattamento: 'assistenzaSanitaria',
  },
  // CCNL Metalmeccanici industria Federmeccanica-Assistal
  {
    id: 'metasalute',
    nome: 'mètaSalute',
    gruppo: 'metalmeccanici',
    dirigente: false,
    descrizione: 'Assistenza sanitaria integrativa, piano base a totale carico dell’azienda.',
    contributoLavoratore: 0,
    contributoDatore: 156,
    calcoloContributoDatore: '13 euro/mese',
    trattamento: 'assistenzaSanitaria',
    note: 'I piani integrativi facoltativi a carico del lavoratore non sono in tabella: usa un fondo personalizzato.',
  },
  // CCNL Dirigenti industria Confindustria-Federmanager, circolari FASI 2026
  {
    id: 'fasi',
    nome: 'FASI',
    gruppo: 'dirigentiIndustria',
    dirigente: true,
    descrizione: 'Assistenza sanitaria integrativa dei dirigenti industriali.',
    contributoLavoratore: 1_120,
    calcoloContributo: '280 euro a trimestre',
    contributoDatore: CONTRIBUTO_AZIENDA_FASI + QUOTA_PENSIONATI_FASI,
    calcoloContributoDatore:
      '545 euro a trimestre + 400 euro a trimestre per i dirigenti pensionati',
    // La quota per i pensionati non concorre al limite del dirigente (Ris. AE 78/E/2004)
    contributoDatoreSolidale: QUOTA_PENSIONATI_FASI,
    trattamento: 'assistenzaSanitaria',
    note: 'La quota per i dirigenti pensionati (art. G del Regolamento FASI) usa l’importo della circolare 2023.',
  },
  {
    id: 'gsFasi',
    nome: 'GS-FASI',
    gruppo: 'dirigentiIndustria',
    dirigente: true,
    descrizione:
      'Gestione Separata FASI: copertura sanitaria dei dirigenti involontariamente disoccupati, finanziata dalle aziende per ogni dirigente in servizio.',
    contributoLavoratore: 0,
    contributoDatore: 100,
    // Finanzia prestazioni per altri dirigenti, non per quello in servizio
    contributoDatoreSolidale: 100,
    trattamento: 'assistenzaSanitaria',
  },
];

const PRESET_FONDI_PENSIONE: readonly PresetFondoPensione[] = [
  {
    id: 'cometa',
    nome: 'Cometa',
    ccnl: 'Metalmeccanici industria',
    contributoLavoratore: 1.2,
    contributoDatore: 2,
    base: 'minimi tabellari del livello (non la RAL)',
    descrizione:
      'Lavoratore almeno 1,2% e azienda 2% dei minimi contrattuali; 2,2% azienda per chi si iscrive entro i 35 anni (dal 1° giugno 2022). Il contributo azienda spetta solo con la quota lavoratore. Il TFR conferito non concorre al plafond.',
  },
  {
    id: 'fonte',
    nome: 'Fon.Te.',
    ccnl: 'Terziario Confcommercio',
    contributoLavoratore: 0.55,
    contributoDatore: 1.55,
    base: 'retribuzione utile al TFR',
    descrizione:
      'Lavoratore almeno 0,55% (di cui 0,05% quota associativa) e azienda 1,55% della retribuzione utile al TFR (art. 107 CCNL), se si conferisce anche il TFR. Per i somministrati EBITEMP aggiunge il 2%.',
  },
  {
    id: 'previndai',
    nome: 'Previndai',
    ccnl: 'Dirigenti industria',
    contributoLavoratore: 2,
    contributoDatore: 6,
    base: 'retribuzione globale lorda effettivamente percepita, fino a 200.000 euro',
    massimaleBase: 200_000,
    descrizione:
      'Dal 1° gennaio 2025 dirigente almeno 2% e azienda 6% (4%, con minimo 4.800 euro l’anno, più 2%) della retribuzione globale lorda fino a 200.000 euro. Il contributo azienda spetta solo se il dirigente versa la propria quota. Seleziona FASI per le aliquote INPS dei dirigenti.',
  },
];

export const FONDI_2026: ParametriFondi = {
  contrattuali: FONDI_CONTRATTUALI,
  presetPensione: PRESET_FONDI_PENSIONE,
  // Art. 10, c. 1, lett. e-bis, TUIR (L. 199/2025)
  plafondPrevidenza: 5_300,
  // Art. 51, c. 2, lett. a, TUIR
  limiteAssistenzaSanitaria: 3_615.2,
};
