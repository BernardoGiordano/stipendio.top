import { conScaglioni2027 } from '../addizionali/2027.comunali';
import { calcolaAddizionali, type AddizionaleComunale } from '../addizionali/addizionali';
import { VOCE_BONUS_MAMME } from '../lavoratrice-madre';
import { PARAMETRI_2026 } from '../parametri/2026';
import { PARAMETRI_2027 } from '../parametri/2027';
import type { FondoContrattualeId, InputCalcoloStipendio, OutputCalcoloStipendio } from '../types';
import { CalcolatoreStipendio } from './stipendio';

const calc2026 = new CalcolatoreStipendio(PARAMETRI_2026);
const calc2027 = new CalcolatoreStipendio(PARAMETRI_2027);

const baseInput: InputCalcoloStipendio = {
  ral: 30_000,
  mensilita: 13,
  tipoContratto: 'indeterminato',
  annoFiscale: 2027,
  regione: 'LO',
  comune: 'DEFAULT',
};

const bonusMamme = (result: OutputCalcoloStipendio) =>
  result.ripartizione.entrate.find((voce) => voce.descrizione === VOCE_BONUS_MAMME)?.importo ?? 0;

describe('IRPEF e contributi 2027', () => {
  it('applica il 33% fino a 55.000 € e le soglie INPS stimate', () => {
    const result = calc2027.calcolaStipendioNetto({ ...baseInput, ral: 60_000 });

    // 60.000 × 9,19% + (60.000 − 58.023) × 1%
    expect(result.contributiInps.totaleContributi).toBeCloseTo(5_533.77, 2);
    // 28.000 × 23% + 26.466,23 × 33%
    expect(result.irpef.irpefLorda).toBeCloseTo(15_173.86, 2);
    expect(result.irpef.dettaglioScaglioni).toHaveLength(2);
  });

  it('riduce l’IRPEF di 500 € al massimo', () => {
    const lorda = (calc: CalcolatoreStipendio) =>
      calc.calcolaStipendioNetto({ ...baseInput, ral: 1, altriRedditi: 100_000 }).irpef.irpefLorda;
    expect(lorda(calc2026) - lorda(calc2027)).toBeCloseTo(500, 6);
  });

  it('usa il massimale stimato', () => {
    const result = calc2027.calcolaStipendioNetto({ ...baseInput, ral: 150_000 });
    expect(result.contributiInps.imponibilePrevidenziale).toBe(126_209);
  });

  it('calcola il TFR sugli scaglioni ordinari se la cessazione è successiva al 2027', () => {
    const tfr = (anniServizio: number) =>
      calc2027.calcolaStipendioNetto({ ...baseInput, ral: 90_000, tfr: { anniServizio } }).tfr!;

    // Reddito di riferimento: (90.000 / 13,5 − 450) × 12 = 74.600
    expect(tfr(1).redditoRiferimento).toBeCloseTo(74_600, 6);
    expect(tfr(1).aliquota).toBeCloseTo(23_778 / 74_600, 10);
    expect(tfr(2).aliquota).toBeCloseTo(24_278 / 74_600, 10);
  });

  it('detrae il 19% delle donazioni ai partiti', () => {
    const input = { ...baseInput, oneriDetraibili: [{ tipo: 'partiti' as const, spesa: 1_000 }] };
    const detrazione = (calc: CalcolatoreStipendio) =>
      calc.calcolaStipendioNetto(input).riepilogoDetrazioni.oneri?.detrazioneSpettante;
    expect(detrazione(calc2026)).toBeCloseTo(260, 6);
    expect(detrazione(calc2027)).toBeCloseTo(190, 6);
  });
});

describe('Primo impiego stabile (art. 360-octies D.Lgs. 117/2026)', () => {
  const conEsenzione = { ...baseInput, primoImpiegoStabile: true };

  it('esenta il 30% del reddito e lo conta nelle detrazioni', () => {
    const result = calc2027.calcolaStipendioNetto(conEsenzione);

    // Reddito: 30.000 − 2.757 = 27.243
    expect(result.primoImpiego).toEqual({
      percentualeEsenzione: 0.3,
      redditoAgevolabile: 27_243,
      importoEsente: expect.closeTo(8_172.9, 6),
    });
    expect(result.irpef.imponibileIrpef).toBeCloseTo(19_070.1, 6);
    expect(result.irpef.irpefLorda).toBeCloseTo(4_386.12, 2);

    // Detrazione sui 27.243 € interi: 1.910 + 1.190 × 757 / 13.000 + 65
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(2_044.29, 2);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBe(1_000);
    expect(result.trattamentoIntegrativo.spetta).toBe(false);
    expect(result.irpefFinale).toBeCloseTo(1_341.83, 2);
  });

  it('si ferma a 40.000 € di reddito', () => {
    const result = calc2027.calcolaStipendioNetto({ ...conEsenzione, ral: 60_000 });
    expect(result.primoImpiego?.redditoAgevolabile).toBe(40_000);
    expect(result.primoImpiego?.importoEsente).toBeCloseTo(12_000, 6);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(60_000 - 5_533.77 - 12_000, 2);
  });

  it('lascia i contributi e il costo aziendale invariati', () => {
    const con = calc2027.calcolaStipendioNetto(conEsenzione);
    const senza = calc2027.calcolaStipendioNetto(baseInput);
    expect(con.contributiInps).toEqual(senza.contributiInps);
    expect(con.costoAziendale).toBe(senza.costoAziendale);
  });

  it('usa il reddito intero per la soglia dell’indennità, applicata alla quota imponibile', () => {
    // Reddito 21.794,40: oltre 20.000 spetta la detrazione, anche se l'imponibile è 15.256,08
    const oltre = calc2027.calcolaStipendioNetto({ ...conEsenzione, ral: 24_000 });
    expect(oltre.cuneoFiscale.spettaIndennita).toBe(false);
    expect(oltre.cuneoFiscale.detrazioneAggiuntiva).toBe(1_000);

    // Reddito 16.345,80, imponibile 11.442,06: 4,8% della sola quota imponibile
    const entro = calc2027.calcolaStipendioNetto({ ...conEsenzione, ral: 18_000 });
    expect(entro.cuneoFiscale.indennitaEsente).toBeCloseTo(549.22, 2);
  });

  it('con redditi bassi l’IRPEF ridotta fa perdere il trattamento integrativo', () => {
    const con = calc2027.calcolaStipendioNetto({ ...conEsenzione, ral: 11_000 });
    const senza = calc2027.calcolaStipendioNetto({ ...baseInput, ral: 11_000 });
    expect(senza.trattamentoIntegrativo.importo).toBe(1_200);
    expect(con.trattamentoIntegrativo.importo).toBe(0);
    expect(con.nettoAnnuo).toBeLessThan(senza.nettoAnnuo);
  });

  it('mantiene la quadratura tra mensilità e netto annuo', () => {
    const { bustePaga, nettoAnnuo } = calc2027.calcolaStipendioNetto(conEsenzione);
    expect(12 * bustePaga.ordinaria.netto + bustePaga.aggiuntiva!.netto).toBeCloseTo(nettoAnnuo, 6);
  });

  it.each<[string, Partial<InputCalcoloStipendio>]>([
    ['un contratto a termine', { tipoContratto: 'determinato' }],
    ['il regime impatriati', { regimeImpatriati: 'nuovo' }],
    ['il regime dei docenti', { regimeImpatriati: 'docentiRicercatori' }],
  ])('non spetta con %s', (_, modifica) => {
    const result = calc2027.calcolaStipendioNetto({ ...conEsenzione, ...modifica });
    expect(result).toEqual(calc2027.calcolaStipendioNetto({ ...baseInput, ...modifica }));
    expect(result.primoImpiego).toBeNull();
  });

  it('spetta agli apprendisti', () => {
    const result = calc2027.calcolaStipendioNetto({
      ...conEsenzione,
      tipoContratto: 'apprendistato',
    });
    expect(result.primoImpiego).not.toBeNull();
  });

  it('non cambia il 2026', () => {
    expect(calc2026.calcolaStipendioNetto(conEsenzione)).toEqual(
      calc2026.calcolaStipendioNetto(baseInput),
    );
  });
});

describe('Fringe benefit sotto i 31 anni', () => {
  const fringe = (calc: CalcolatoreStipendio, input: Partial<InputCalcoloStipendio>) =>
    calc.calcolaStipendioNetto({ ...baseInput, ...input }).fringeBenefit;

  it.each([
    [2_000, 0],
    [2_000.01, 2_000.01],
  ])('con %d € di buoni l’imponibile è %d €', (buoniAcquisto, imponibile) => {
    const result = fringe(calc2027, { under31: true, fringeBenefit: { buoniAcquisto } });
    expect(result.sogliaEsenzione).toBe(2_000);
    expect(result.valoreImponibile).toBe(imponibile);
  });

  it('dai 31 anni e nel 2026 la soglia resta di 1.000 €', () => {
    const fringeBenefit = { buoniAcquisto: 1_500 };
    expect(fringe(calc2027, { fringeBenefit }).valoreImponibile).toBe(1_500);
    expect(fringe(calc2026, { under31: true, fringeBenefit }).valoreImponibile).toBe(1_500);
  });
});

describe('Lavoratrici madri 2027', () => {
  const madre = (numeroFigli: number, input: Partial<InputCalcoloStipendio> = {}) => ({
    ...baseInput,
    ...input,
    lavoratriceMadre: { numeroFigli, etaFiglioPiuPiccolo: 5 },
  });

  it('con tre figli sostituisce l’esonero con il bonus, senza limiti di reddito', () => {
    const input = madre(3, { ral: 60_000 });
    const nel2026 = calc2026.calcolaStipendioNetto(input);
    const nel2027 = calc2027.calcolaStipendioNetto(input);

    expect(nel2026.contributiInps.esoneroLavoratriceMadre).toBeCloseTo(3_000, 6);
    expect(bonusMamme(nel2026)).toBe(0);
    expect(nel2027.contributiInps.esoneroLavoratriceMadre).toBe(0);
    expect(bonusMamme(nel2027)).toBe(1_200);
  });

  it('con due figli mantiene il limite di 40.000 €', () => {
    expect(bonusMamme(calc2027.calcolaStipendioNetto(madre(2)))).toBe(1_200);
    expect(bonusMamme(calc2027.calcolaStipendioNetto(madre(2, { ral: 60_000 })))).toBe(0);
  });

  it('nel 2026 il limite vale anche con tre figli', () => {
    const determinato = { tipoContratto: 'determinato' as const };
    expect(bonusMamme(calc2026.calcolaStipendioNetto(madre(3, determinato)))).toBe(720);
    expect(
      bonusMamme(calc2026.calcolaStipendioNetto(madre(3, { ...determinato, ral: 60_000 }))),
    ).toBe(0);
  });
});

describe('Datore e fondi 2027', () => {
  it.each([
    ['donne', 7_800],
    ['donneZes', 9_600],
  ] as const)('applica il tetto del bonus %s', (tipo, esonero) => {
    const result = calc2027.calcolaStipendioNetto({
      ...baseInput,
      ral: 50_000,
      opzioniDatore: { esonero: { tipo } },
    });
    expect(result.contributiDatore.esonero).toBeCloseTo(esonero, 6);
  });

  it('aggiorna Negri e Fast e segnala i fondi in attesa', () => {
    const fondo = (id: FondoContrattualeId, { fondi } = PARAMETRI_2027) =>
      fondi.contrattuali.find((f) => f.id === id)!;

    expect(fondo('fondoMarioNegri').contributoDatore).toBeCloseTo(9_138.35, 2);
    expect(fondo('fondoMarioNegri').contributoLavoratore).toBe(1_184.49);
    expect(fondo('fondoFast').contributoDatore).toBe(138);
    expect(fondo('fondoEst')).toEqual(fondo('fondoEst', PARAMETRI_2026));
    for (const id of ['fasdac', 'fasi', 'sanimpresa'] as const) {
      expect(fondo(id).note).toContain('Importi del 2026');
      expect(fondo(id).contributoDatore).toBe(fondo(id, PARAMETRI_2026).contributoDatore);
    }
  });
});

describe('Addizionali 2027', () => {
  const regionale = (regione: string, redditoComplessivo: number, dati = PARAMETRI_2027) =>
    calcolaAddizionali(
      {
        redditoComplessivo,
        regione,
        comune: 'DEFAULT',
        figliACarico: [],
        altriRedditiSogliaAddizionale: 0,
        irpefDovuta: true,
      },
      dati.addizionali,
    ).addizionaleRegionale;

  it.each([
    // 199,50 + 250,90 + 12.000 × 2,63%
    ['ER', 40_000, 766],
    // Aliquota ridotta dell'1,73%, senza la detrazione di 60 €
    ['LA', 29_000, 501.7],
    ['LA', 35_000, 605.5],
    // 15.000 × 1,73% + 20.001 × 3,33%
    ['LA', 35_001, 925.53],
    // 615 + 519 − 700 − 125
    ['BZ', 80_000, 309],
    ['AB', 55_000, 1_242.5],
    ['LI', 55_000, 1_203],
  ])('%s con %d € di reddito', (regione, reddito, atteso) => {
    expect(regionale(regione, reddito)).toBeCloseTo(atteso, 2);
  });

  it.each(['PI', 'VE', 'TN', 'PU', 'LO'])('%s mantiene le regole del 2026', (regione) => {
    expect(regionale(regione, 60_000)).toBe(regionale(regione, 60_000, PARAMETRI_2026));
  });

  describe('Comuni', () => {
    const comune = (limiti: number[]): AddizionaleComunale => ({
      n: 'Comune',
      p: 'MI',
      r: 'LO',
      e: 15_000,
      s: limiti.map((l, i) => ({ l, a: 0.006 + i * 0.001 })),
    });

    it('sposta la soglia dei tre scaglioni IRPEF con le stesse aliquote', () => {
      expect(conScaglioni2027(comune([28_000, 50_000, Infinity]))).toEqual(
        comune([28_000, 55_000, Infinity]),
      );
    });

    it('lascia invariati gli altri comuni', () => {
      const invariati = [
        comune([15_000, 28_000, 50_000, Infinity]),
        comune([28_000, Infinity]),
        comune([15_000, 50_000, Infinity]),
        { n: 'Comune', p: 'MI', r: 'LO', a: 0.008 },
      ];
      for (const invariato of invariati) expect(conScaglioni2027(invariato)).toBe(invariato);
    });

    it('converte tutto l’elenco', () => {
      const limiti = ({ addizionali }: typeof PARAMETRI_2027) =>
        Object.values(addizionali.comunali).map((c) =>
          ('s' in c ? c.s.map(({ l }) => l) : []).join(),
        );
      const conSoglia = (parametri: typeof PARAMETRI_2027, soglie: string) =>
        limiti(parametri).filter((l) => l === soglie).length;

      expect(limiti(PARAMETRI_2027)).toHaveLength(limiti(PARAMETRI_2026).length);
      expect(conSoglia(PARAMETRI_2027, '28000,50000,Infinity')).toBe(0);
      expect(conSoglia(PARAMETRI_2027, '28000,55000,Infinity')).toBe(
        conSoglia(PARAMETRI_2026, '28000,50000,Infinity') +
          conSoglia(PARAMETRI_2026, '28000,55000,Infinity'),
      );
    });
  });
});
