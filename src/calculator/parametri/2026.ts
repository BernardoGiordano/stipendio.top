import { ADDIZIONALE_DEFAULT, ADDIZIONALI_COMUNALI } from '../addizionali/2026.comunali';
import { ADDIZIONALI_REGIONALI } from '../addizionali/2026.regionali';
import { FONDI_2026 } from '../fondi/2026';
import type { ParametriFiscali } from './types';

export const PARAMETRI_2026: ParametriFiscali = {
  anno: 2026,

  irpef: [
    { limite: 28_000, aliquota: 0.23 },
    { limite: 50_000, aliquota: 0.33 },
    { limite: Infinity, aliquota: 0.43 },
  ],

  // Art. 13 TUIR
  detrazioniLavoro: {
    sogliaFascia1: 15_000,
    sogliaFascia2: 28_000,
    sogliaFascia3: 50_000,
    importoFascia1: 1_955,
    minimoIndeterminato: 690,
    minimoDeterminato: 1_380,
    importoBase: 1_910,
    importoVariabileFascia2: 1_190,
    maggiorazione: { oltre: 25_000, finoA: 35_000, importo: 65 },
  },

  // Art. 12 TUIR
  detrazioniFamiliari: {
    limiteRedditoCarico: 2_840.51,
    limiteRedditoFigliGiovani: 4_000,
    etaMassimaFigliGiovani: 24,
    etaMinimaFigli: 21,
    etaMassimaFigli: 30,
    importoTeoricoFigli: 950,
    coefficienteBaseFigli: 95_000,
    incrementoPerFiglio: 15_000,
    importoTeoricoAltri: 750,
    coefficienteBaseAltri: 80_000,
  },

  // Art. 12, c. 1, lett. a e b, TUIR
  detrazioneConiuge: {
    importoBaseFascia1: 800,
    coefficienteRiduzioneFascia1: 110,
    importoFissoFascia2: 690,
    sogliaFascia1: 15_000,
    sogliaFascia2: 40_000,
    sogliaFascia3: 80_000,
    maggiorazioni: [
      { oltre: 29_000, finoA: 29_200, importo: 10 },
      { oltre: 29_200, finoA: 34_700, importo: 20 },
      { oltre: 34_700, finoA: 35_000, importo: 30 },
      { oltre: 35_000, finoA: 35_100, importo: 20 },
      { oltre: 35_100, finoA: 35_200, importo: 10 },
    ],
  },

  oneriDetraibili: {
    regole: {
      art15: { aliquota: 19, riduzioneReddito: true },
      mutuiDal2025: { aliquota: 19 },
      mutuiDal2022Al2024: { aliquota: 19, fuoriMassimale: true },
      mutuiFinoAl2021: { aliquota: 19, fuoriMassimale: true },
      assicurazioniFinoAl2024: { aliquota: 19, fuoriMassimale: true, riduzioneReddito: true },
      partiti: { aliquota: 26, riduzioneFissa: true },
      assicurazioniSuperbonus: { aliquota: 90, riduzioneFissa: true },
      altri: { aliquota: 0 },
    },
    // Art. 16-ter TUIR, dal 2025
    massimale: {
      sogliaReddito: 75_000,
      fasce: [
        { limiteReddito: 100_000, spesa: 14_000 },
        { limiteReddito: Infinity, spesa: 8_000 },
      ],
      coefficientiFamiliari: [0.5, 0.7, 0.85, 1],
    },
    // Art. 15, c. 3-bis, TUIR
    riduzioneReddito: { oltre: 120_000, finoA: 240_000 },
    // Art. 16-ter, c. 5-bis, TUIR (L. 199/2025), dal 2026
    riduzioneFissa: { sogliaReddito: 200_000, importo: 440 },
  },

  // L. 207/2024, art. 1, c. 4-9
  cuneoFiscale: {
    sogliaIndennita: 20_000,
    percentualiIndennita: [
      { limite: 8_500, percentuale: 0.071 },
      { limite: 15_000, percentuale: 0.053 },
      { limite: Infinity, percentuale: 0.048 },
    ],
    detrazioneBase: 1_000,
    sogliaDecalage: 32_000,
    sogliaDetrazione: 40_000,
  },

  // D.L. 3/2020, art. 1
  trattamentoIntegrativo: {
    importoMassimo: 1_200,
    sogliaPiena: 15_000,
    sogliaParziale: 28_000,
    clausolaSalvaguardia: 75,
  },

  // Soglie: circolare INPS n. 6 del 30 gennaio 2026
  contributiInps: {
    base: 0.0919,
    quotaCigs: 0.003,
    apprendista: 0.0584,
    aggiuntivo: 0.01,
    sogliaAggiuntivo: 56_224,
    massimale: 122_295,
  },

  // Borse post-laurea (D.L. 45/2025, L. 79/2025)
  gestioneSeparataBorse: {
    aliquotaTotale: 0.3503,
    aliquotaRidotta: 0.24,
    quotaBorsista: 1 / 3,
    quotaEnte: 2 / 3,
  },

  // Circolari INPS 27/2024, 139/2025 e 106/2026. L'esonero vale dal 2024 al 2026
  lavoratriceMadre: {
    esoneroTreFigli: true,
    tettoEsoneroMensile: 250,
    bonusMensile: 60,
    sogliaRedditoBonus: 40_000,
    sogliaRedditoTreFigli: true,
  },

  // Soglie valide per il triennio 2025-2027 (L. 207/2024, art. 1, c. 390-391)
  fringeBenefit: { sogliaSenzaFigli: 1_000, sogliaConFigli: 2_000 },

  // Art. 51, c. 4, lett. a), TUIR, come modificato dal D.Lgs. 148/2026, art. 2
  autoAziendale: {
    percorrenzaConvenzionale: 15_000,
    percentualeElettrico: 0.1,
    percentualeIbridoPlugIn: 0.2,
    percentualeAltri: 0.5,
    // L. 160/2019, art. 1, c. 633: per i contratti ancora in essere vale il testo del 2019
    percentualeContrattiEntroGiugno2020: 0.3,
    fasceCO2: [
      { limite: 60, percentuale: 0.25 },
      { limite: 160, percentuale: 0.3 },
      { limite: 190, percentuale: 0.5 },
      { limite: Infinity, percentuale: 0.6 },
    ],
    anniVetusta: 5,
    maggiorazioneVetusta: 0.5,
    maggiorazioneAccessori: 0.05,
  },

  // Art. 51, c. 2, lett. c), TUIR
  buoniPasto: { cartacei: 4, elettronici: 10 },

  // Art. 51, c. 5 e 6, TUIR
  trasferta: {
    indennitaItalia: 46.48,
    indennitaEstero: 77.47,
    riduzione: { nessuno: 0, uno: 1 / 3, entrambi: 2 / 3 },
    quotaImponibileTrasfertista: 0.5,
  },

  // L. 207/2024, art. 1, c. 386. È una franchigia: l'eccedenza è imponibile (Circ. AdE 4/E/2025, par. 2.7)
  rimborsoAffittoNeoassunto: { limiteEsenzione: 5_000 },

  // L. 208/2015, art. 1, c. 182-190. Per i premi erogati nel 2026 e nel 2027 l'art. 1, c. 9,
  // L. 199/2025 riduce l'aliquota all'1% e alza il limite a €5.000 (Ris. AdE 22/E/2026)
  premioRisultato: {
    aliquotaSostitutiva: 0.01,
    limite: 5_000,
    limiteRedditoAnnoPrecedente: 80_000,
    // Art. 55 D.L. 50/2017
    quotaDecontribuzione: 800,
  },

  // L. 199/2025, art. 1, c. 7 e 10-11 (sostitutive), c. 18-21 (trattamento integrativo)
  componentiSostitutive: {
    incrementiCcnl: { aliquota: 0.05, sogliaReddito: 33_000, rinnoviDal: 2024, rinnoviAl: 2026 },
    maggiorazioniTurni: { aliquota: 0.15, sogliaReddito: 40_000, limite: 1_500 },
    turismo: { aliquota: 0.15, sogliaReddito: 40_000, periodo: '1° gennaio–30 settembre' },
    // L. 197/2022, art. 1, c. 58-62, come modificata dalla L. 207/2024, art. 1, c. 520
    mance: { aliquota: 0.05, sogliaReddito: 75_000, quotaReddito: 0.3 },
  },

  fondi: FONDI_2026,

  datore: {
    // Commercio/Terziario
    aliquoteInps: {
      ivs: 0.2381,
      base: 0.2898,
      conCigs: 0.2968,
      apprendista: 0.1161,
      // Art. 1, c. 773, L. 296/2006, più NASpI 1,31% e formazione 0,30%
      apprendistaFinoA9Dipendenti: [0.0311, 0.0461],
      dirigente: 0.2654,
      dirigenteConCigs: 0.2724,
    },
    // Art. 2, c. 28, L. 92/2012 e art. 3, c. 2, D.L. 87/2018
    addizionaleNaspi: { aliquota: 0.014, aumentoPerRinnovo: 0.005 },
    // Art. 16 D.Lgs. 252/2005, art. 9-bis D.L. 103/1991
    contributoSolidarieta: 0.1,
    // Art. 55 D.L. 50/2017
    riduzioneAliquotaPremioRisultato: 0.2,
    // Art. 2120 c.c.; art. 3, c. 15-16, L. 297/1982
    tfr: { divisore: 13.5, contributoAggiuntivoIvs: 0.005 },
    // D.L. 60/2024 (Decreto Coesione), fino a 24 mesi
    esoneri: [
      {
        id: 'giovani',
        nome: 'Bonus Giovani',
        percentuale: 1,
        tettoMensile: 500,
        descrizione:
          'Under 35 mai assunti a tempo indeterminato (art. 22 D.L. 60/2024): 100% dei contributi fino a 500 euro al mese.',
      },
      {
        id: 'giovaniZes',
        nome: 'Bonus Giovani (ZES unica)',
        percentuale: 1,
        tettoMensile: 650,
        descrizione:
          'Bonus Giovani per sedi nella ZES unica del Mezzogiorno (art. 22, c. 3, D.L. 60/2024): 100% dei contributi fino a 650 euro al mese.',
      },
      {
        id: 'donne',
        nome: 'Bonus Donne',
        percentuale: 1,
        tettoMensile: 650,
        descrizione:
          'Donne svantaggiate (art. 23 D.L. 60/2024): 100% dei contributi fino a 650 euro al mese.',
      },
      {
        id: 'zes',
        nome: 'Bonus ZES',
        percentuale: 1,
        tettoMensile: 650,
        descrizione:
          'Over 35 disoccupati da almeno 24 mesi, in aziende fino a 10 dipendenti nella ZES unica (art. 24 D.L. 60/2024): 100% dei contributi fino a 650 euro al mese.',
      },
    ],
  },

  tfr: {
    // Art. 2120, c. 4, c.c.
    rivalutazione: { fissa: 0.015, quotaInflazione: 0.75 },
    // Art. 11, c. 3, D.Lgs. 47/2000, al 17% dal 2015 (art. 1, c. 623, L. 190/2014)
    impostaSostitutivaRivalutazione: 0.17,
    // Art. 11, c. 6, D.Lgs. 252/2005
    aliquotaFondoPensione: { base: 0.15, anniPieni: 15, riduzioneAnnua: 0.003, minima: 0.09 },
    // Art. 2, c. 514, L. 244/2007 e D.M. 20 marzo 2008
    detrazione: {
      piena: 70,
      sogliaPiena: 7_500,
      intermedia: 50,
      variabile: 20,
      sogliaIntermedia: 28_000,
      sogliaFinale: 30_000,
    },
  },

  addizionali: {
    regionali: ADDIZIONALI_REGIONALI,
    comunali: ADDIZIONALI_COMUNALI,
    comunaleDefault: ADDIZIONALE_DEFAULT,
    quozienteArt12: { base: 95_000, incrementoPerFiglio: 15_000 },
  },
};
