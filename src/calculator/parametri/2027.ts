import { ADDIZIONALI_COMUNALI_2027 } from '../addizionali/2027.comunali';
import { ADDIZIONALI_REGIONALI_2027 } from '../addizionali/2027.regionali';
import { FONDI_2027 } from '../fondi/2027';
import { PARAMETRI_2026 } from './2026';
import type { ParametriFiscali } from './types';

/**
 * Le chiavi riprese dal 2026 restano uguali nelle fonti disponibili al 25 dicembre 2026. I commi
 * senza altra indicazione sono dell'art. 1 della legge di bilancio 2027, nel testo approvato dalla
 * Camera il 22 dicembre 2026 (A.S. 2132).
 */
export const PARAMETRI_2027: ParametriFiscali = {
  ...PARAMETRI_2026,
  anno: 2027,
  provvisorio:
    'Valori provvisori: la legge di bilancio attende il voto del Senato e le soglie INPS sono stimate.',

  // C. 29, solo per il 2027
  irpef: [
    { limite: 28_000, aliquota: 0.23 },
    { limite: 55_000, aliquota: 0.33 },
    { limite: Infinity, aliquota: 0.43 },
  ],
  irpefAnniSuccessivi: PARAMETRI_2026.irpef,

  oneriDetraibili: {
    ...PARAMETRI_2026.oneriDetraibili,
    regole: {
      ...PARAMETRI_2026.oneriDetraibili.regole,
      // C. 154
      partiti: { aliquota: 19, riduzioneFissa: true },
    },
  },

  // Stime: soglie 2026 (56.224 e 122.295,40) rivalutate del 3,2% (D.M. 13 novembre 2026)
  contributiInps: {
    ...PARAMETRI_2026.contributiInps,
    sogliaAggiuntivo: 58_023,
    massimale: 126_209,
  },

  // C. 247. L'esonero per tre figli finisce il 31 dicembre 2026 (L. 213/2023, art. 1, c. 180)
  lavoratriceMadre: {
    ...PARAMETRI_2026.lavoratriceMadre,
    esoneroTreFigli: false,
    bonusMensile: 100,
    sogliaRedditoTreFigli: false,
  },

  // C. 174, art. 360-octies D.Lgs. 117/2026
  primoImpiego: {
    percentualeEsenzione: 0.3,
    limiteReddito: 40_000,
    etaMassima: 30,
    assunzioniDal: 2026,
    assunzioniAl: 2027,
  },

  // C. 175
  fringeBenefit: { ...PARAMETRI_2026.fringeBenefit, sogliaUnder31: 2_000 },

  // C. 25, 26 e 28. Le mance sono a regime (art. 227 D.Lgs. 117/2026)
  componentiSostitutive: {
    ...PARAMETRI_2026.componentiSostitutive,
    incrementiCcnl: { aliquota: 0.05, sogliaReddito: 33_000, rinnoviDal: 2024, rinnoviAl: 2027 },
  },

  fondi: FONDI_2027,

  datore: {
    ...PARAMETRI_2026.datore,
    // C. 168: D.L. 62/2026 esteso alle assunzioni del 2027, per 12 o 24 mesi
    esoneri: [
      {
        id: 'giovani',
        nome: 'Bonus Giovani',
        percentuale: 1,
        tettoMensile: 500,
        descrizione:
          'Under 35 svantaggiati assunti a tempo indeterminato (art. 2 D.L. 62/2026): 100% dei contributi fino a 500 euro al mese.',
      },
      {
        id: 'giovaniZes',
        nome: 'Bonus Giovani (ZES unica)',
        percentuale: 1,
        tettoMensile: 650,
        descrizione:
          'Bonus Giovani per sedi nella ZES unica del Mezzogiorno (art. 2 D.L. 62/2026): 100% dei contributi fino a 650 euro al mese.',
      },
      {
        id: 'donne',
        nome: 'Bonus Donne',
        percentuale: 1,
        tettoMensile: 650,
        descrizione:
          'Donne svantaggiate (art. 1 D.L. 62/2026): 100% dei contributi fino a 650 euro al mese.',
      },
      {
        id: 'donneZes',
        nome: 'Bonus Donne (residenti nella ZES unica)',
        percentuale: 1,
        tettoMensile: 800,
        descrizione:
          'Bonus Donne per le lavoratrici residenti nella ZES unica del Mezzogiorno (art. 1 D.L. 62/2026): 100% dei contributi fino a 800 euro al mese.',
      },
      {
        id: 'zes',
        nome: 'Bonus ZES',
        percentuale: 1,
        tettoMensile: 650,
        descrizione:
          'Dai 35 anni, disoccupati da almeno 24 mesi, in aziende fino a 10 dipendenti nella ZES unica (art. 3 D.L. 62/2026): 100% dei contributi fino a 650 euro al mese.',
      },
    ],
  },

  addizionali: {
    ...PARAMETRI_2026.addizionali,
    regionali: ADDIZIONALI_REGIONALI_2027,
    comunali: ADDIZIONALI_COMUNALI_2027,
  },
};
