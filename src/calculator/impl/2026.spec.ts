import { PARAMETRI_2026 } from '../parametri/2026';
import { CalcolatoreStipendio, limiteIndennitaTrasferta } from './stipendio';
import { VOCE_BONUS_MAMME } from '../lavoratrice-madre';
import { VOCE_TURISMO } from '../componenti-sostitutive';
import { percepitaAParte, somma } from '../ripartizione';
import type {
  CategoriaEntrata,
  FondoContrattualeId,
  InputCalcoloStipendio,
  OutputCalcoloStipendio,
  RimborsiTrasferta,
  Trasfertista,
} from '../types';

const calc = new CalcolatoreStipendio(PARAMETRI_2026);

function fondo(result: OutputCalcoloStipendio, id: FondoContrattualeId) {
  return result.fondiContrattuali.find((f) => f.id === id);
}

function entrateDi(result: OutputCalcoloStipendio, categoria: CategoriaEntrata) {
  return somma(result.ripartizione.entrate.filter((voce) => voce.categoria === categoria));
}

function aliquotaInpsDatore(result: OutputCalcoloStipendio) {
  return result.ripartizione.entrate.find((voce) => voce.categoria === 'contributiDatore')
    ?.aliquota;
}

const CONTRIBUTO_FONDO_NEGRI_2026 = 1184.49;
const CONTRIBUTO_FONDO_PASTORE_2026 = 464.81;
const CONTRIBUTO_CFMT_2026 = 166;
const CONTRIBUTO_FASDAC_2026 = 859.08;
const CONTRIBUTO_FONDO_EST_2026 = 24;

const baseInput: InputCalcoloStipendio = {
  ral: 25_000,
  mensilita: 13,
  tipoContratto: 'indeterminato',
  annoFiscale: 2026,
  regione: 'LO',
  comune: 'F205',
};

describe('Redditi a imposta sostitutiva per le agevolazioni', () => {
  const conImponibile = (imponibile: number) => ({ ...baseInput, ral: imponibile / 0.9081 });

  it('a 30.000 € di lavoro e 20.000 € di cedolare azzera le due detrazioni senza variare l’IRPEF lorda', () => {
    const input = { ...conImponibile(30_000), coniuge: { redditoAnnuo: 0 } };
    const senzaCedolare = calc.calcolaStipendioNetto(input);
    const alLimite = calc.calcolaStipendioNetto({
      ...input,
      redditiSostitutivi: { cedolareSecca: 20_000 },
    });
    const sottoIlLimite = calc.calcolaStipendioNetto({
      ...input,
      redditiSostitutivi: { cedolareSecca: 19_999.99 },
    });

    expect(sottoIlLimite.detrazioniLavoro.detrazioneEffettiva).toBeGreaterThan(0);
    expect(alLimite.detrazioniLavoro.detrazioneEffettiva).toBe(0);
    expect(alLimite.cuneoFiscale.detrazioneAggiuntiva).toBe(0);
    expect(alLimite.detrazioniFamiliari.detrazioneConiuge).toBeCloseTo(517.5);
    expect(alLimite.irpef).toEqual(senzaCedolare.irpef);
    expect(alLimite.irpef.imponibileIrpef).toBeCloseTo(30_000);
    expect(alLimite.irpef.irpefLorda).toBeCloseTo(7_100);
  });

  it.each([
    [20_000, true, false, 0],
    [20_000.01, false, true, 1_000],
    [32_000, false, true, 1_000],
    [32_000.01, false, true, 999.99875],
    [40_000, false, true, 0],
    [40_000.01, false, false, 0],
  ] as const)(
    'verifica le soglie del cuneo con €%d di reddito di riferimento',
    (reddito, indennita, detrazione, importo) => {
      const result = calc.calcolaStipendioNetto({
        ...conImponibile(12_000),
        redditiSostitutivi: { cedolareSecca: reddito - 12_000 },
      });

      expect(result.cuneoFiscale.spettaIndennita).toBe(indennita);
      expect(result.cuneoFiscale.spettaDetrazione).toBe(detrazione);
      expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(indennita ? 636 : 0);
      expect(result.cuneoFiscale.detrazioneAggiuntiva).toBeCloseTo(importo, 6);
    },
  );

  it.each([
    [15_000, true, true, 1_200],
    [15_000.01, true, false, 1_200],
    [28_000, true, false, 205],
    [28_000.01, false, false, 0],
  ] as const)(
    'verifica il trattamento integrativo con €%d di reddito di riferimento',
    (reddito, spetta, importoPieno, importo) => {
      const result = calc.calcolaStipendioNetto({
        ...conImponibile(11_000),
        redditiSostitutivi: { regimeForfettario: reddito - 11_000 },
        oneriDetraibili: [{ tipo: 'mutuiFinoAl2021', spesa: 4_000 }],
      });

      expect(result.trattamentoIntegrativo).toMatchObject({ spetta, importoPieno });
      expect(result.trattamentoIntegrativo.importo).toBeCloseTo(importo);
    },
  );

  it.each([
    ['cedolareSecca', 0.071, 568, false],
    ['regimeForfettario', 0.071, 568, false],
    ['mance', 0.053, 477, true],
  ] as const)(
    'distingue %s dal reddito di lavoro ai fini di cuneo e capienza',
    (tipo, percentuale, indennita, capiente) => {
      const result = calc.calcolaStipendioNetto({
        ...conImponibile(8_000),
        redditiSostitutivi: { [tipo]: 1_000 },
      });

      expect(result.irpef.imponibileIrpef).toBeCloseTo(8_000);
      expect(result.cuneoFiscale.percentualeIndennita).toBe(percentuale);
      expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(indennita);
      expect(result.trattamentoIntegrativo.spetta).toBe(capiente);
    },
  );

  it('esclude premi, incrementi CCNL e maggiorazioni a sostitutiva dalla soglia del cuneo', () => {
    const result = calc.calcolaStipendioNetto({
      ...conImponibile(20_100),
      premioRisultato: { importo: 1_000 },
      componentiSostitutive: {
        incrementiCcnl: 1_000,
        maggiorazioniTurni: 500,
        redditoAnnoPrecedente: 30_000,
      },
    });

    expect(result.cuneoFiscale.spettaIndennita).toBe(true);
    expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(result.irpef.imponibileIrpef * 0.048);
  });
});

describe('Componenti con imposta sostitutiva', () => {
  it('scorpora gli aumenti già nella RAL e applica il 5% fino alla soglia del reddito precedente', () => {
    const input = { ...baseInput, ral: 50_000 };
    const ordinario = calc.calcolaStipendioNetto(input);
    const result = calc.calcolaStipendioNetto({
      ...input,
      componentiSostitutive: { incrementiCcnl: 1_000, redditoAnnoPrecedente: 33_000 },
    });

    expect(result.componentiSostitutive[0].imponibileSostitutiva).toBeCloseTo(908.1);
    expect(result.componentiSostitutive[0].impostaSostitutiva).toBeCloseTo(45.405);
    expect(result.contributiInps).toEqual(ordinario.contributiInps);
    expect(result.costoAziendale).toBeCloseTo(ordinario.costoAziendale);
    expect(entrateDi(result, 'retribuzione')).toBe(input.ral);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(ordinario.irpef.imponibileIrpef - 908.1);
    expect(result.bustePaga.aggiuntiva?.altreTrattenute).toBeCloseTo(45.405 / 13);
    expect(result.bustePaga.ordinaria.netto * 12 + result.nettoMensilitaAggiuntiva).toBeCloseTo(
      result.nettoAnnuo,
    );

    const sopraSoglia = calc.calcolaStipendioNetto({
      ...input,
      componentiSostitutive: { incrementiCcnl: 1_000, redditoAnnoPrecedente: 33_000.01 },
    });
    expect(sopraSoglia.componentiSostitutive[0].impostaSostitutiva).toBe(0);
    expect(sopraSoglia.nettoAnnuo).toBeCloseTo(ordinario.nettoAnnuo);
  });

  it('applica il limite di 1.500 euro al netto dei contributi, indipendentemente dal premio', () => {
    const input = {
      ...baseInput,
      premioRisultato: { importo: 5_000 },
      componentiSostitutive: { maggiorazioniTurni: 2_000, redditoAnnoPrecedente: 40_000 },
    };
    const result = calc.calcolaStipendioNetto(input);
    expect(result.contributiInps.imponibilePrevidenziale).toBe(32_000);
    expect(result.componentiSostitutive[0]).toMatchObject({
      imponibileSostitutiva: 1_500,
      impostaSostitutiva: 225,
    });
    expect(result.componentiSostitutive[0].imponibileOrdinario).toBeCloseTo(316.2);
    expect(result.premioRisultato?.imponibileSostitutiva).toBeCloseTo(4_540.5);
    expect(
      somma(
        result.ripartizione.trattenute.filter((voce) => voce.categoria === 'impostaSostitutiva'),
      ),
    ).toBeCloseTo(225 + 45.405);

    const { mance } = PARAMETRI_2026.componentiSostitutive;
    const senzaRegimeTurni = new CalcolatoreStipendio({
      ...PARAMETRI_2026,
      componentiSostitutive: { mance },
    }).calcolaStipendioNetto(input);
    expect(senzaRegimeTurni.componentiSostitutive[0].impostaSostitutiva).toBe(0);
    expect(senzaRegimeTurni.componentiSostitutive[0].imponibileOrdinario).toBeCloseTo(1_816.2);
  });

  it('esclude solo la quota agevolata delle mance da IRPEF, INPS e INAIL e la include nelle detrazioni', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      opzioniDatore: { tassoInail: 4 },
      componentiSostitutive: {
        mance: 12_000,
        redditoCompartoMance: 35_000,
        redditoAnnoPrecedente: 75_000,
      },
    });
    const confronto = calc.calcolaStipendioNetto({
      ...baseInput,
      retribuzioneVariabile: 1_500,
      altriRedditi: 10_500,
      opzioniDatore: { tassoInail: 4 },
    });

    expect(result.componentiSostitutive[0]).toMatchObject({
      lordo: 12_000,
      imponibileSostitutiva: 10_500,
      impostaSostitutiva: 525,
    });
    expect(result.componentiSostitutive[0].imponibileOrdinario).toBeCloseTo(1_362.15);
    expect(result.contributiInps.imponibilePrevidenziale).toBe(26_500);
    expect(result.contributiDatore.premioInail).toBeCloseTo(106);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(confronto.irpef.imponibileIrpef - 10_500);
    expect(result.detrazioniLavoro).toEqual(confronto.detrazioniLavoro);
    expect(result.ripartizione.entrate).toContainEqual(
      expect.objectContaining({ descrizione: 'Mance', importo: 12_000, pagatore: 'clienti' }),
    );
    expect(result.costoAziendale).toBeCloseTo(confronto.costoAziendale - 1_500);
  });

  it.each([{ redditoAnnoPrecedente: 75_000.01 }, { rinunciaMance: true }])(
    'assoggetta tutte le mance a contributi e IRPEF senza accesso al regime (%j)',
    (opzione) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        componentiSostitutive: {
          mance: 2_000,
          redditoCompartoMance: 27_000,
          redditoAnnoPrecedente: 75_000,
          ...opzione,
        },
      });
      expect(result.contributiInps.imponibilePrevidenziale).toBe(27_000);
      expect(result.componentiSostitutive[0].impostaSostitutiva).toBe(0);
      expect(result.componentiSostitutive[0].imponibileOrdinario).toBeCloseTo(1_816.2);
    },
  );

  it('versa il 15% della retribuzione agevolabile nel turismo come trattamento integrativo speciale', () => {
    const input = { ...baseInput, retribuzioneVariabile: 3_000 };
    const ordinario = calc.calcolaStipendioNetto(input);
    const result = calc.calcolaStipendioNetto({
      ...input,
      componentiSostitutive: {
        retribuzioneAgevolabileTurismo: 3_000,
        redditoAnnoPrecedente: 40_000,
      },
    });
    expect(result.ripartizione.entrate).toContainEqual(
      expect.objectContaining({ descrizione: VOCE_TURISMO, importo: 450, pagatore: 'stato' }),
    );
    expect(result.nettoAnnuo - ordinario.nettoAnnuo).toBeCloseTo(450);
    expect(result.irpef).toEqual(ordinario.irpef);
    expect(result.costoAziendale).toBeCloseTo(ordinario.costoAziendale);
    expect(
      result.ripartizione.trattenute.some((voce) => voce.categoria === 'impostaSostitutiva'),
    ).toBe(false);
  });

  it('con un regime di rientro tassa al 5% la sola quota imponibile degli incrementi', () => {
    const input = { ...baseInput, ral: 30_000, regimeImpatriati: 'precedente70' as const };
    const senzaIncrementi = calc.calcolaStipendioNetto(input);
    const result = calc.calcolaStipendioNetto({
      ...input,
      componentiSostitutive: { incrementiCcnl: 1_000, redditoAnnoPrecedente: 20_000 },
    });

    // €908,10 al netto dei contributi: il 70% è esente, il 30% paga il 5%
    const [incrementi] = result.componentiSostitutive;
    expect(incrementi.importoEsente).toBeCloseTo(635.67);
    expect(incrementi.imponibileSostitutiva).toBeCloseTo(272.43);
    expect(incrementi.impostaSostitutiva).toBeCloseTo(13.6215);
    expect(result.regimeImpatriati).toEqual(senzaIncrementi.regimeImpatriati);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(
      senzaIncrementi.irpef.imponibileIrpef - 272.43,
    );
    expect(result.bustePaga.aggiuntiva?.altreTrattenute).toBeCloseTo(13.6215 / 13);
    expect(result.bustePaga.ordinaria.netto * 12 + result.nettoMensilitaAggiuntiva).toBeCloseTo(
      result.nettoAnnuo,
    );
  });

  it('con un regime di rientro applica il limite di 1.500 euro dopo l’esenzione', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      regimeImpatriati: 'proroga50',
      componentiSostitutive: { maggiorazioniTurni: 4_000, redditoAnnoPrecedente: 40_000 },
    });

    // €3.632,40 al netto dei contributi: metà esente, €1.500 a sostitutiva, il resto ordinario
    const [turni] = result.componentiSostitutive;
    expect(turni.importoEsente).toBeCloseTo(1_816.2);
    expect(turni).toMatchObject({ imponibileSostitutiva: 1_500, impostaSostitutiva: 225 });
    expect(turni.imponibileOrdinario).toBeCloseTo(316.2);
  });

  describe('rinuncia separata (L. 199/2025, art. 1, c. 7 e 10-11)', () => {
    const componenti = {
      redditoAnnoPrecedente: 30_000,
      incrementiCcnl: 1_000,
      maggiorazioniTurni: 1_000,
      mance: 1_000,
      redditoCompartoMance: 31_000,
    };
    const conComponenti = (dati: Partial<typeof componenti> & Record<string, unknown> = {}) =>
      calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        componentiSostitutive: { ...componenti, ...dati },
      });
    const voce = (result: OutputCalcoloStipendio, descrizione: string) =>
      result.componentiSostitutive.find((c) => c.descrizione === descrizione)!;
    const CCNL = 'Incrementi da rinnovi CCNL';
    const TURNI = 'Lavoro notturno, festivo e a turni';

    it('riporta gli incrementi CCNL a IRPEF e addizionali, preservando turni, mance e contributi', () => {
      const agevolato = conComponenti();
      const result = conComponenti({ rinunciaIncrementiCcnl: true });
      const incrementi = voce(agevolato, CCNL);

      expect(incrementi.impostaSostitutiva).toBeCloseTo(incrementi.imponibileSostitutiva * 0.05);
      expect(voce(result, CCNL)).toMatchObject({
        lordo: 1_000,
        aliquota: 0,
        imponibileSostitutiva: 0,
        impostaSostitutiva: 0,
      });
      expect(voce(result, CCNL).imponibileOrdinario).toBeCloseTo(incrementi.imponibileSostitutiva);
      expect(voce(result, TURNI)).toEqual(voce(agevolato, TURNI));
      expect(voce(result, 'Mance')).toEqual(voce(agevolato, 'Mance'));
      expect(result.contributiInps).toEqual(agevolato.contributiInps);
      expect(result.costoAziendale).toBeCloseTo(agevolato.costoAziendale);
      expect(result.irpef.imponibileIrpef).toBeCloseTo(
        agevolato.irpef.imponibileIrpef + incrementi.imponibileSostitutiva,
      );
      expect(result.addizionali.addizionaleRegionale).toBeGreaterThan(
        agevolato.addizionali.addizionaleRegionale,
      );
      expect(result.addizionali.addizionaleComunale).toBeGreaterThan(
        agevolato.addizionali.addizionaleComunale,
      );
    });

    it('tassa gli incrementi rinunciati come oltre la soglia di accesso', () => {
      // Con €35.000 nel 2025 solo gli incrementi CCNL superano la soglia
      expect(conComponenti({ rinunciaIncrementiCcnl: true })).toEqual(
        conComponenti({ redditoAnnoPrecedente: 35_000 }),
      );
    });

    it('riporta notturno, festivo e turni a IRPEF e addizionali, preservando incrementi, mance e contributi', () => {
      const agevolato = conComponenti();
      const result = conComponenti({ rinunciaMaggiorazioniTurni: true });
      const turni = voce(agevolato, TURNI);

      expect(turni.impostaSostitutiva).toBeCloseTo(turni.imponibileSostitutiva * 0.15);
      expect(voce(result, TURNI)).toMatchObject({ aliquota: 0, impostaSostitutiva: 0 });
      expect(voce(result, TURNI).imponibileOrdinario).toBeCloseTo(turni.imponibileSostitutiva);
      expect(voce(result, CCNL)).toEqual(voce(agevolato, CCNL));
      expect(voce(result, 'Mance')).toEqual(voce(agevolato, 'Mance'));
      expect(result.contributiInps).toEqual(agevolato.contributiInps);
      expect(result.irpef.imponibileIrpef).toBeCloseTo(
        agevolato.irpef.imponibileIrpef + turni.imponibileSostitutiva,
      );
      expect(result.addizionali.addizionaleRegionale).toBeGreaterThan(
        agevolato.addizionali.addizionaleRegionale,
      );
    });

    it('con entrambe le rinunce tassa le due componenti come oltre soglia e conserva le mance', () => {
      const result = conComponenti({
        rinunciaIncrementiCcnl: true,
        rinunciaMaggiorazioniTurni: true,
      });

      // Con €41.000 nel 2025 restano agevolabili solo le mance
      expect(result).toEqual(conComponenti({ redditoAnnoPrecedente: 41_000 }));
      expect(voce(result, 'Mance').impostaSostitutiva).toBeGreaterThan(0);
      expect(
        somma(result.ripartizione.trattenute.filter((v) => v.categoria === 'impostaSostitutiva')),
      ).toBeCloseTo(voce(result, 'Mance').impostaSostitutiva);
    });

    it('non cambia nulla per la componente sopra soglia o con la sola rinuncia alle mance', () => {
      const sopraSoglia = { redditoAnnoPrecedente: 35_000 };
      expect(conComponenti({ ...sopraSoglia, rinunciaIncrementiCcnl: true })).toEqual(
        conComponenti(sopraSoglia),
      );

      // Le mance rinunciate entrano nella base contributiva: le altre voci cambiano solo per arrotondamento
      const result = conComponenti({ rinunciaMance: true });
      const agevolato = conComponenti();
      for (const descrizione of [CCNL, TURNI]) {
        expect(voce(result, descrizione).impostaSostitutiva).toBeCloseTo(
          voce(agevolato, descrizione).impostaSostitutiva,
          9,
        );
      }
      expect(voce(result, 'Mance').impostaSostitutiva).toBe(0);
    });
  });
});

describe('Agevolazioni per le lavoratrici madri', () => {
  const dueFigli = { numeroFigli: 2, etaFiglioPiuPiccolo: 9 };
  const treFigli = { numeroFigli: 3, etaFiglioPiuPiccolo: 17 };
  const bonusMamme = (result: OutputCalcoloStipendio) =>
    result.ripartizione.entrate.find((voce) => voce.descrizione === VOCE_BONUS_MAMME);

  it('applica il tetto annuo, aumenta l’imponibile IRPEF e conserva il costo aziendale', () => {
    const input = { ...baseInput, ral: 45_000 };
    const senza = calc.calcolaStipendioNetto(input);
    const con = calc.calcolaStipendioNetto({ ...input, lavoratriceMadre: treFigli });

    expect(con.contributiInps.esoneroLavoratriceMadre).toBe(3_000);
    expect(con.contributiInps.totaleContributi).toBeCloseTo(
      senza.contributiInps.totaleContributi - 3_000,
    );
    expect(con.irpef.imponibileIrpef).toBeCloseTo(senza.irpef.imponibileIrpef + 3_000);
    expect(con.costoAziendale).toBe(senza.costoAziendale);
    expect(bonusMamme(con)).toBeUndefined();
  });

  it('conserva la CIGS e applica un solo tetto nel mese della tredicesima', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      aziendaConCigs: true,
      lavoratriceMadre: treFigli,
    });
    const ivsPerMensilita = (baseInput.ral * 0.0919) / 13;
    const { ordinaria, aggiuntiva } = result.bustePaga;

    expect(result.contributiInps.esoneroLavoratriceMadre).toBeCloseTo(11 * ivsPerMensilita + 250);
    expect(ordinaria.contributiInps).toBeCloseTo((baseInput.ral * 0.003) / 13);
    expect(aggiuntiva!.contributiInps).toBeCloseTo(
      2 * ivsPerMensilita - 250 + (baseInput.ral * 0.003) / 13,
    );
    expect(12 * ordinaria.netto + aggiuntiva!.netto).toBeCloseTo(result.nettoAnnuo, 6);
  });

  it('applica l’esonero anche all’apprendistato e usa i mesi spettanti', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 75_000,
      tipoContratto: 'apprendistato',
      lavoratriceMadre: { ...treFigli, mesiSpettanti: 5 },
    });

    expect(result.contributiInps.esoneroLavoratriceMadre).toBe(1_250);
    expect(bonusMamme(result)).toBeUndefined();
  });

  it('calcola l’imposta sostitutiva sul premio dopo l’esonero IVS', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 15_000,
      mensilita: 12,
      premioRisultato: { importo: 1_000 },
      lavoratriceMadre: treFigli,
    });

    expect(result.contributiInps.totaleContributi).toBeCloseTo(0);
    expect(result.premioRisultato?.contributiLavoratore).toBeCloseTo(0);
    expect(result.premioRisultato?.imponibileSostitutiva).toBeCloseTo(1_000);
  });

  it('nel 2026 il bonus è di €60 al mese', () => {
    expect(PARAMETRI_2026.lavoratriceMadre.bonusMensile).toBe(60);
  });

  it.each([40, 60])('con un bonus di €%i al mese lo aggiunge al percepito', (bonusMensile) => {
    const calcolatore = new CalcolatoreStipendio({
      ...PARAMETRI_2026,
      lavoratriceMadre: { ...PARAMETRI_2026.lavoratriceMadre, bonusMensile },
    });
    const senza = calcolatore.calcolaStipendioNetto(baseInput);
    const con = calcolatore.calcolaStipendioNetto({
      ...baseInput,
      lavoratriceMadre: { ...dueFigli, mesiSpettanti: 7 },
    });
    const importo = bonusMensile * 7;

    expect(bonusMamme(con)).toMatchObject({ importo, pagatore: 'stato', destinazione: 'esente' });
    expect(con.totalePercepito).toBeCloseTo(senza.totalePercepito + importo);
    expect(con.nettoMensilePercepito).toBeCloseTo(senza.nettoMensilePercepito + importo / 12);
    expect(con.bustePaga).toEqual(senza.bustePaga);
    expect(con.nettoAnnuo).toBe(senza.nettoAnnuo);
    expect(con.irpef).toEqual(senza.irpef);
    expect(con.aliquotaEffettiva).toBe(senza.aliquotaEffettiva);
    expect(con.costoAziendale).toBe(senza.costoAziendale);
  });

  it('usa il reddito da lavoro al netto dell’INPS e include il premio detassato', () => {
    const input = {
      ...baseInput,
      ral: 44_000,
      altriRedditi: 2_000,
      lavoratriceMadre: { ...dueFigli, altriRedditiLavoro: 43.6 },
    };
    // 44.000 − 9,19% + 43,60 = 40.000. Gli altri redditi del TUIR non sono redditi da lavoro.
    expect(bonusMamme(calc.calcolaStipendioNetto(input))?.importo).toBe(720);
    expect(
      bonusMamme(calc.calcolaStipendioNetto({ ...input, premioRisultato: { importo: 500 } })),
    ).toBeUndefined();
  });

  it.each([
    ['cedolareSecca', 720],
    ['regimeForfettario', undefined],
    ['mance', undefined],
  ] as const)('verifica la soglia del Bonus mamme con il reddito %s', (tipo, importo) => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 44_000,
      lavoratriceMadre: dueFigli,
      redditiSostitutivi: { [tipo]: 100 },
    });

    expect(bonusMamme(result)?.importo).toBe(importo);
  });

  it('esclude dalla soglia le somme esenti, come i buoni pasto', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 43_000,
      benefitNonTassati: { buoniPasto: 1_760, buoniPastoElettronici: true },
      lavoratriceMadre: dueFigli,
    });

    // 43.000 − 9,19% = 39.048,30. I 1.760 € di buoni pasto (8 € × 220 giorni) sono esenti.
    expect(result.benefitNonTassati.buoniPastoEsenti).toBe(1_760);
    expect(bonusMamme(result)?.importo).toBe(720);
  });

  it('riconosce il bonus con tre figli e un contratto a tempo determinato', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      tipoContratto: 'determinato',
      lavoratriceMadre: treFigli,
    });

    expect(result.contributiInps.esoneroLavoratriceMadre).toBe(0);
    expect(bonusMamme(result)?.importo).toBe(720);
  });

  it.each([
    { ...dueFigli, etaFiglioPiuPiccolo: 10 },
    { ...treFigli, etaFiglioPiuPiccolo: 18 },
    { ...treFigli, numeroFigli: 1 },
  ])('esclude la configurazione fuori dai limiti %o', (lavoratriceMadre) => {
    const result = calc.calcolaStipendioNetto({ ...baseInput, lavoratriceMadre });

    expect(result.contributiInps.esoneroLavoratriceMadre).toBe(0);
    expect(bonusMamme(result)).toBeUndefined();
  });

  it('esclude il bonus per le borse di studio', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      tipoContratto: 'borsaDiStudio',
      lavoratriceMadre: dueFigli,
    });

    expect(bonusMamme(result)).toBeUndefined();
  });
});

describe('Fringe benefit auto aziendale', () => {
  describe('Correttivo 2026', () => {
    const auto = { costoKmAci: 0.5, tipoAlimentazione: 'altro' } as const;

    it.each([
      ['daLuglio2020Al2024', 2021, 2_250, 0],
      ['daLuglio2020Al2024', 2020, 3_375, 0.5],
      ['ordinaria', 2021, 3_750, 0],
      ['ordinaria', 2020, 5_625, 0.5],
    ] as const)(
      'applica la maggiorazione dal sesto anno (%s, immatricolazione %i)',
      (assegnazione, annoPrimaImmatricolazione, valore, maggiorazioneVetusta) => {
        const result = calc.calcolaStipendioNetto({
          ...baseInput,
          fringeBenefit: {
            autoAziendale: { ...auto, assegnazione, annoPrimaImmatricolazione, emissioniCO2: 100 },
          },
        });
        const base = calc.calcolaStipendioNetto(baseInput);

        expect(result.fringeBenefit.autoAziendale).toMatchObject({ valore, maggiorazioneVetusta });
        expect(result.fringeBenefit.valoreAutoImponibile).toBe(valore);
        expect(result.contributiInps.imponibilePrevidenziale).toBe(baseInput.ral + valore);
        expect(result.irpef.imponibileIrpef - base.irpef.imponibileIrpef).toBeCloseTo(
          valore * (1 - 0.0919),
          2,
        );
      },
    );

    it.each([
      ['daLuglio2020Al2024', 2020, 1_687.5, 0.3],
      ['nel2025ConOrdineEntro2024', 2025, 1_125, 0.3],
      ['ordinaria', 2025, 1_875, 0.5],
    ] as const)(
      'usa l’assegnazione originaria (%s) anche per sei mesi al nuovo dipendente nel 2026',
      (assegnazione, annoPrimaImmatricolazione, valore, percentualeApplicata) => {
        const result = calc.calcolaStipendioNetto({
          ...baseInput,
          fringeBenefit: {
            autoAziendale: {
              ...auto,
              assegnazione,
              annoPrimaImmatricolazione,
              emissioniCO2: 100,
              mesiUtilizzo: 6,
            },
          },
        });

        expect(result.fringeBenefit.autoAziendale).toMatchObject({ valore, percentualeApplicata });
      },
    );

    it.each([
      [false, 1_457.5, 0],
      [true, 1_541.875, 0.05],
    ] as const)(
      'calcola gli accessori fuori tabella (%s) sul valore maggiorato e poi sottrae la trattenuta',
      (accessoriNonInclusi, valore, maggiorazioneAccessori) => {
        const result = calc.calcolaStipendioNetto({
          ...baseInput,
          fringeBenefit: {
            autoAziendale: {
              ...auto,
              assegnazione: 'daLuglio2020Al2024',
              annoPrimaImmatricolazione: 2020,
              emissioniCO2: 100,
              mesiUtilizzo: 6,
              accessoriNonInclusi,
              trattenutaDipendente: 230,
            },
          },
        });

        expect(result.fringeBenefit.autoAziendale?.valore).toBeCloseTo(valore);
        expect(result.fringeBenefit.autoAziendale?.maggiorazioneAccessori).toBe(
          maggiorazioneAccessori,
        );
        expect(result.fringeBenefit.trattenutaAutoDipendente).toBe(230);
      },
    );

    it('include il valore intero negli imponibili se gli accessori fanno superare la soglia', () => {
      const elettrica = { ...auto, costoKmAci: 0.65, tipoAlimentazione: 'elettrico' } as const;
      const esente = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { autoAziendale: elettrica },
      });
      const imponibile = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { autoAziendale: { ...elettrica, accessoriNonInclusi: true } },
      });

      expect(esente.fringeBenefit.valoreEsente).toBe(975);
      expect(esente.fringeBenefit.valoreAutoImponibile).toBe(0);
      expect(imponibile.fringeBenefit.valoreAutoImponibile).toBeCloseTo(1_023.75);
      expect(imponibile.contributiInps.imponibilePrevidenziale).toBeCloseTo(
        baseInput.ral + 1_023.75,
      );
      expect(imponibile.irpef.imponibileIrpef - esente.irpef.imponibileIrpef).toBeCloseTo(
        1_023.75 * (1 - 0.0919),
      );
    });

    it('mantiene il 30% per un contratto ancora in corso stipulato entro giugno 2020', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: {
            ...auto,
            assegnazione: 'contrattoEntroGiugno2020',
            annoPrimaImmatricolazione: 2019,
            emissioniCO2: 190,
            accessoriNonInclusi: true,
          },
        },
      });

      expect(result.fringeBenefit.autoAziendale).toMatchObject({
        valore: 2_250,
        percentualeApplicata: 0.3,
        maggiorazioneVetusta: 0,
        maggiorazioneAccessori: 0,
      });
    });
  });

  describe('Scenario utente: RAL 25k, auto pre-2025, CO2 127, trattenuta 2242', () => {
    // Calcolo atteso:
    // CO2 127 → fascia 61-160 → percentuale 30%
    // Valore convenzionale = 0.542 × 15000 × 0.30 = 2439
    // Netto trattenuta = max(0, 2439 - 2242) = 197
    // 197 < soglia 1000 → esente → imponibile previdenziale = RAL
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: {
        autoAziendale: {
          costoKmAci: 0.542,
          tipoAlimentazione: 'altro',
          mesiUtilizzo: 12,
          trattenutaDipendente: 2242,
          assegnatoPre2025: true,
          emissioniCO2: 127,
        },
      },
    });

    it('il valore auto deve essere il netto della trattenuta (€197)', () => {
      expect(result.fringeBenefit.autoAziendale).not.toBeNull();
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(197, 0);
    });

    it('la percentuale applicata deve essere 30% (CO2 61-160)', () => {
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.3);
    });

    it('la soglia non deve essere superata (197 < 1000)', () => {
      expect(result.fringeBenefit.sogliaSuperata).toBe(false);
    });

    it('il valore imponibile deve essere 0 (sotto soglia)', () => {
      expect(result.fringeBenefit.valoreImponibile).toBe(0);
    });

    it("l'imponibile previdenziale deve restare uguale alla RAL", () => {
      expect(result.contributiInps.imponibilePrevidenziale).toBe(25_000);
    });

    it('la trattenuta dipendente deve ridurre il netto annuo', () => {
      const resultSenza = calc.calcolaStipendioNetto(baseInput);
      expect(resultSenza.nettoAnnuo - result.nettoAnnuo).toBeCloseTo(2242, 0);
    });
  });

  describe('Auto pre-2025 senza trattenuta, fringe sopra soglia', () => {
    // CO2 127 → 30%, costoKm 0.542
    // Valore = 0.542 × 15000 × 0.30 = 2439
    // 2439 > 1000 → tassabile → imponibile = RAL + 2439
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: {
        autoAziendale: {
          costoKmAci: 0.542,
          tipoAlimentazione: 'altro',
          mesiUtilizzo: 12,
          trattenutaDipendente: 0,
          assegnatoPre2025: true,
          emissioniCO2: 127,
        },
      },
    });

    it('il valore auto deve essere €2439 (senza trattenuta)', () => {
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(2439, 0);
    });

    it('la soglia deve essere superata (2439 > 1000)', () => {
      expect(result.fringeBenefit.sogliaSuperata).toBe(true);
    });

    it("l'imponibile previdenziale deve aumentare del fringe benefit", () => {
      expect(result.contributiInps.imponibilePrevidenziale).toBeCloseTo(25_000 + 2439, 0);
    });
  });

  describe('Percentuali CO2 regime pre-2025', () => {
    const autoBase = {
      costoKmAci: 0.5,
      tipoAlimentazione: 'altro' as const,
      mesiUtilizzo: 12,
      trattenutaDipendente: 0,
      assegnatoPre2025: true,
    };

    it('CO2 ≤ 60 → 25%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { autoAziendale: { ...autoBase, emissioniCO2: 60 } },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.25);
      // 0.5 × 15000 × 0.25 = 1875
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(1875, 0);
    });

    it('CO2 61-160 → 30%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { autoAziendale: { ...autoBase, emissioniCO2: 160 } },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.3);
      // 0.5 × 15000 × 0.30 = 2250
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(2250, 0);
    });

    it('CO2 161-190 → 50%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { autoAziendale: { ...autoBase, emissioniCO2: 190 } },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.5);
      // 0.5 × 15000 × 0.50 = 3750
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(3750, 0);
    });

    it('CO2 > 190 → 60%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { autoAziendale: { ...autoBase, emissioniCO2: 191 } },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.6);
      // 0.5 × 15000 × 0.60 = 4500
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(4500, 0);
    });
  });

  describe('Percentuali regime 2026 (tipo alimentazione)', () => {
    const autoBase = {
      costoKmAci: 0.5,
      mesiUtilizzo: 12,
      trattenutaDipendente: 0,
    };

    it('elettrico → 10%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: { ...autoBase, tipoAlimentazione: 'elettrico' as const },
        },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.1);
      // 0.5 × 15000 × 0.10 = 750
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(750, 0);
    });

    it('ibrido plug-in → 20%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: { ...autoBase, tipoAlimentazione: 'ibrido_plugin' as const },
        },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.2);
      // 0.5 × 15000 × 0.20 = 1500
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(1500, 0);
    });

    it('altro (benzina, diesel, GPL, metano) → 50%', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: { ...autoBase, tipoAlimentazione: 'altro' as const },
        },
      });
      expect(result.fringeBenefit.autoAziendale!.percentualeApplicata).toBe(0.5);
      // 0.5 × 15000 × 0.50 = 3750
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(3750, 0);
    });
  });

  describe('Soglia esenzione con figli a carico', () => {
    it('senza figli, soglia = €1000', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.1,
            tipoAlimentazione: 'elettrico',
            mesiUtilizzo: 12,
          },
        },
      });
      // 0.1 × 15000 × 0.10 = 150, sotto soglia 1000
      expect(result.fringeBenefit.sogliaEsenzione).toBe(1_000);
      expect(result.fringeBenefit.sogliaSuperata).toBe(false);
    });

    it('con figli, soglia = €2000', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        haFigliACarico: true,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.3,
            tipoAlimentazione: 'elettrico',
            mesiUtilizzo: 12,
          },
        },
      });
      // 0.3 × 15000 × 0.10 = 450, sotto soglia 2000
      expect(result.fringeBenefit.sogliaEsenzione).toBe(2_000);
      expect(result.fringeBenefit.sogliaSuperata).toBe(false);
    });

    it('figlio inserito ma oltre il limite di reddito: soglia resta €1000', () => {
      const fringeBenefit = { buoniAcquisto: 1_500 };
      const aCarico = calc.calcolaStipendioNetto({
        ...baseInput,
        figli: [{ eta: 25, disabile: false, redditoAnnuo: 2_000 }],
        fringeBenefit,
      });
      const nonACarico = calc.calcolaStipendioNetto({
        ...baseInput,
        figli: [{ eta: 25, disabile: false, redditoAnnuo: 5_000 }],
        fringeBenefit,
      });
      expect(aCarico.fringeBenefit.sogliaEsenzione).toBe(2_000);
      expect(aCarico.fringeBenefit.sogliaSuperata).toBe(false);
      expect(nonACarico.fringeBenefit.sogliaEsenzione).toBe(1_000);
      expect(nonACarico.fringeBenefit.sogliaSuperata).toBe(true);
    });

    it('con figli a carico, benefit sopra 1000 ma sotto 2000 resta esente', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        haFigliACarico: true,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.5,
            tipoAlimentazione: 'ibrido_plugin',
            mesiUtilizzo: 12,
          },
        },
      });
      // 0.5 × 15000 × 0.20 = 1500, sotto soglia 2000
      expect(result.fringeBenefit.autoAziendale!.valore).toBeCloseTo(1500, 0);
      expect(result.fringeBenefit.sogliaSuperata).toBe(false);
      expect(result.fringeBenefit.valoreImponibile).toBe(0);
    });
  });

  describe('Rapporto mesi utilizzo', () => {
    it('6 mesi di utilizzo dimezza il valore', () => {
      const result12 = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.5,
            tipoAlimentazione: 'altro',
            mesiUtilizzo: 12,
          },
        },
      });
      const result6 = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.5,
            tipoAlimentazione: 'altro',
            mesiUtilizzo: 6,
          },
        },
      });
      expect(result6.fringeBenefit.autoAziendale!.valore).toBeCloseTo(
        result12.fringeBenefit.autoAziendale!.valore / 2,
        2,
      );
    });
  });

  describe('Trattenuta non può generare valore negativo', () => {
    it('se trattenuta > valore convenzionale, il fringe benefit è 0', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.1,
            tipoAlimentazione: 'elettrico',
            mesiUtilizzo: 12,
            trattenutaDipendente: 5000,
          },
        },
      });
      // 0.1 × 15000 × 0.10 = 150, trattenuta 5000 → max(0, 150-5000) = 0
      expect(result.fringeBenefit.autoAziendale!.valore).toBe(0);
      expect(result.fringeBenefit.valoreImponibile).toBe(0);
    });
  });

  describe('Effetto su imponibile e netto con RAL alta', () => {
    it('RAL 50k + auto diesel senza trattenuta: imponibile aumenta', () => {
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 50_000,
      });
      const resultCon = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 50_000,
        fringeBenefit: {
          autoAziendale: {
            costoKmAci: 0.6,
            tipoAlimentazione: 'altro',
            mesiUtilizzo: 12,
          },
        },
      });
      // 0.6 × 15000 × 0.50 = 4500, sopra soglia 1000
      const fringeAtteso = 0.6 * 15_000 * 0.5;
      expect(resultCon.contributiInps.imponibilePrevidenziale).toBeCloseTo(
        resultSenza.contributiInps.imponibilePrevidenziale + fringeAtteso,
        0,
      );
    });
  });
});

describe('Fondo Mario Negri', () => {
  it('senza flag fondoMarioNegri, il campo fondoNegri deve essere null', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    expect(fondo(result, 'fondoMarioNegri')).toBeUndefined();
  });

  it('con flag fondoMarioNegri, il contributo annuo deve essere €1.184,49', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoMarioNegri: true,
    });

    expect(fondo(result, 'fondoMarioNegri')).toBeDefined();
    expect(fondo(result, 'fondoMarioNegri')!.contributoAnnuo).toBeCloseTo(
      CONTRIBUTO_FONDO_NEGRI_2026,
      2,
    );
  });

  it('il contributo mensile deve essere contributoAnnuo / 12', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoMarioNegri: true,
    });

    expect(fondo(result, 'fondoMarioNegri')).toBeDefined();
    expect(fondo(result, 'fondoMarioNegri')!.contributoMensile).toBeCloseTo(
      CONTRIBUTO_FONDO_NEGRI_2026 / 12,
      2,
    );
  });

  it("l'imponibile IRPEF deve essere ridotto di €1.184,49", () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoMarioNegri: true,
    });

    const differenzaImponibile =
      resultSenza.irpef.imponibileIrpef - resultCon.irpef.imponibileIrpef;
    expect(differenzaImponibile).toBeCloseTo(CONTRIBUTO_FONDO_NEGRI_2026, 2);
  });

  it('il risparmio fiscale è la differenza reale di imposte, non la sola aliquota marginale', () => {
    const input: InputCalcoloStipendio = {
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    };
    const senza = calc.calcolaStipendioNetto(input);
    const con = calc.calcolaStipendioNetto({ ...input, fondoMarioNegri: true });
    const caricoFiscale = (r: OutputCalcoloStipendio) =>
      r.irpefFinale + r.addizionali.totaleAddizionali - r.totaleBonus;

    expect(fondo(con, 'fondoMarioNegri')).toBeDefined();
    const risparmio = fondo(con, 'fondoMarioNegri')!.risparmioFiscaleStimato;
    expect(risparmio).toBeCloseTo(caricoFiscale(senza) - caricoFiscale(con), 6);
    // Oltre al 43% IRPEF pesano addizionale regionale (1,73%) e comunale Milano (0,8%)
    expect(risparmio).toBeCloseTo(CONTRIBUTO_FONDO_NEGRI_2026 * (0.43 + 0.0173 + 0.008), 2);
    // Il netto migliora esattamente del risparmio, al netto della trattenuta
    expect(con.nettoAnnuo - senza.nettoAnnuo).toBeCloseTo(
      risparmio - CONTRIBUTO_FONDO_NEGRI_2026,
      6,
    );
  });

  it('il netto annuo deve essere ridotto del costo netto effettivo (~€675)', () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoMarioNegri: true,
    });

    const differenzaNetto = resultSenza.nettoAnnuo - resultCon.nettoAnnuo;
    expect(differenzaNetto).toBeGreaterThan(600);
    expect(differenzaNetto).toBeLessThan(700);
  });

  it('il contributo è fisso €1.184,49 indipendentemente dalla RAL', () => {
    const rals = [40_000, 60_000, 80_000, 100_000, 150_000];

    for (const ral of rals) {
      const result = calc.calcolaStipendioNetto({
        ral,
        mensilita: 13,
        tipoContratto: 'indeterminato',
        annoFiscale: 2026,
        regione: 'LO',
        comune: 'F205',
        fondoMarioNegri: true,
      });

      expect(fondo(result, 'fondoMarioNegri')).toBeDefined();
      expect(fondo(result, 'fondoMarioNegri')!.contributoAnnuo).toBeCloseTo(
        CONTRIBUTO_FONDO_NEGRI_2026,
        2,
      );
    }
  });
});

describe('Fondo Antonio Pastore', () => {
  it('senza flag fondoPastore, il campo fondoPastore deve essere null', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    expect(fondo(result, 'fondoPastore')).toBeUndefined();
  });

  it('con flag fondoPastore, il contributo annuo deve essere €464,81', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoPastore: true,
    });

    expect(fondo(result, 'fondoPastore')).toBeDefined();
    expect(fondo(result, 'fondoPastore')!.contributoAnnuo).toBeCloseTo(
      CONTRIBUTO_FONDO_PASTORE_2026,
      2,
    );
  });

  it('il contributo mensile deve essere contributoAnnuo / 12', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoPastore: true,
    });

    expect(fondo(result, 'fondoPastore')).toBeDefined();
    expect(fondo(result, 'fondoPastore')!.contributoMensile).toBeCloseTo(
      CONTRIBUTO_FONDO_PASTORE_2026 / 12,
      2,
    );
  });

  it("l'imponibile IRPEF NON deve essere ridotto (non deducibile)", () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoPastore: true,
    });

    expect(resultCon.irpef.imponibileIrpef).toBeCloseTo(resultSenza.irpef.imponibileIrpef, 2);
  });

  it('il netto annuo deve essere ridotto esattamente di €464,81', () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoPastore: true,
    });

    const differenzaNetto = resultSenza.nettoAnnuo - resultCon.nettoAnnuo;
    expect(differenzaNetto).toBeCloseTo(CONTRIBUTO_FONDO_PASTORE_2026, 2);
  });

  it('il contributo è fisso €464,81 indipendentemente dalla RAL', () => {
    const rals = [40_000, 60_000, 80_000, 100_000, 150_000];

    for (const ral of rals) {
      const result = calc.calcolaStipendioNetto({
        ral,
        mensilita: 13,
        tipoContratto: 'indeterminato',
        annoFiscale: 2026,
        regione: 'LO',
        comune: 'F205',
        fondoPastore: true,
      });

      expect(fondo(result, 'fondoPastore')).toBeDefined();
      expect(fondo(result, 'fondoPastore')!.contributoAnnuo).toBeCloseTo(
        CONTRIBUTO_FONDO_PASTORE_2026,
        2,
      );
    }
  });

  it('può coesistere con Fondo Mario Negri', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoMarioNegri: true,
      fondoPastore: true,
    });

    expect(fondo(result, 'fondoMarioNegri')).toBeDefined();
    expect(fondo(result, 'fondoPastore')).toBeDefined();
    expect(fondo(result, 'fondoMarioNegri')!.contributoAnnuo).toBeCloseTo(
      CONTRIBUTO_FONDO_NEGRI_2026,
      2,
    );
    expect(fondo(result, 'fondoPastore')!.contributoAnnuo).toBeCloseTo(
      CONTRIBUTO_FONDO_PASTORE_2026,
      2,
    );

    // Verifica che entrambi i contributi siano inclusi nelle trattenute
    const resultSolo = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    // Il netto con entrambi i fondi deve essere inferiore a quello senza fondi
    expect(result.nettoAnnuo).toBeLessThan(resultSolo.nettoAnnuo);
  });
});

describe('CFMT (Centro di Formazione Management del Terziario)', () => {
  it('senza flag cfmt, il campo cfmt deve essere null', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    expect(fondo(result, 'cfmt')).toBeUndefined();
  });

  it('con flag cfmt, il contributo annuo deve essere €166', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      cfmt: true,
    });

    expect(fondo(result, 'cfmt')).toBeDefined();
    expect(fondo(result, 'cfmt')!.contributoAnnuo).toBeCloseTo(CONTRIBUTO_CFMT_2026, 2);
  });

  it('il contributo mensile deve essere contributoAnnuo / 12', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      cfmt: true,
    });

    expect(fondo(result, 'cfmt')).toBeDefined();
    expect(fondo(result, 'cfmt')!.contributoMensile).toBeCloseTo(CONTRIBUTO_CFMT_2026 / 12, 2);
  });

  it("NON deve ridurre l'imponibile IRPEF (stessa IRPEF con/senza CFMT)", () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      cfmt: true,
    });

    expect(resultCon.irpef.imponibileIrpef).toBeCloseTo(resultSenza.irpef.imponibileIrpef, 2);
  });

  it('deve ridurre il netto esattamente di €166', () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      cfmt: true,
    });

    const differenzaNetto = resultSenza.nettoAnnuo - resultCon.nettoAnnuo;
    expect(differenzaNetto).toBeCloseTo(CONTRIBUTO_CFMT_2026, 2);
  });
});

describe('FASDAC (Fondo Assistenza Sanitaria Dirigenti)', () => {
  it('senza flag fasdac, il campo fasdac deve essere null', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    expect(fondo(result, 'fasdac')).toBeUndefined();
  });

  it('con flag fasdac, il contributo annuo deve essere €859,08', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fasdac: true,
    });

    expect(fondo(result, 'fasdac')).toBeDefined();
    expect(fondo(result, 'fasdac')!.contributoAnnuo).toBeCloseTo(CONTRIBUTO_FASDAC_2026, 2);
  });

  it('il contributo mensile deve essere contributoAnnuo / 12', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fasdac: true,
    });

    expect(fondo(result, 'fasdac')).toBeDefined();
    expect(fondo(result, 'fasdac')!.contributoMensile).toBeCloseTo(CONTRIBUTO_FASDAC_2026 / 12, 2);
  });

  it("esclude la quota del dirigente dall'imponibile IRPEF (art. 51, c. 2, lett. a, TUIR)", () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fasdac: true,
    });

    // Quota azienda in servizio (5,29% meno LTC) e quota dirigente restano sotto €3.615,20:
    // la gestione pensionati e il premio LTC non concorrono al limite (Ris. AE 78/E/2004)
    expect(resultCon.assistenzaSanitaria!.eccedenza).toBe(0);
    expect(resultSenza.irpef.imponibileIrpef - resultCon.irpef.imponibileIrpef).toBeCloseTo(
      CONTRIBUTO_FASDAC_2026,
      2,
    );
    // L'imponibile previdenziale non cambia
    expect(resultCon.contributiInps.imponibilePrevidenziale).toBe(
      resultSenza.contributiInps.imponibilePrevidenziale,
    );
  });

  it('deve ridurre il netto di €859,08 meno il risparmio fiscale', () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 80_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fasdac: true,
    });

    const differenzaNetto = resultSenza.nettoAnnuo - resultCon.nettoAnnuo;
    const risparmio = fondo(resultCon, 'fasdac')!.risparmioFiscaleStimato;
    expect(risparmio).toBeGreaterThan(0);
    expect(differenzaNetto).toBeCloseTo(CONTRIBUTO_FASDAC_2026 - risparmio, 2);
  });
});

describe('Fondo EST (Assistenza Sanitaria Integrativa dipendenti CCNL Commercio)', () => {
  it('senza flag fondoEst, il campo fondoEst deve essere null', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    expect(fondo(result, 'fondoEst')).toBeUndefined();
  });

  it('con flag fondoEst, il contributo annuo deve essere €24', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoEst: true,
    });

    expect(fondo(result, 'fondoEst')).toBeDefined();
    expect(fondo(result, 'fondoEst')!.contributoAnnuo).toBeCloseTo(CONTRIBUTO_FONDO_EST_2026, 2);
  });

  it('il contributo mensile deve essere €2', () => {
    const result = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoEst: true,
    });

    expect(fondo(result, 'fondoEst')).toBeDefined();
    expect(fondo(result, 'fondoEst')!.contributoMensile).toBeCloseTo(
      CONTRIBUTO_FONDO_EST_2026 / 12,
      2,
    );
  });

  it("esclude la quota del dipendente dall'imponibile IRPEF (art. 51, c. 2, lett. a, TUIR)", () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoEst: true,
    });

    expect(resultSenza.irpef.imponibileIrpef - resultCon.irpef.imponibileIrpef).toBeCloseTo(
      CONTRIBUTO_FONDO_EST_2026,
      2,
    );
    expect(resultCon.contributiInps.imponibilePrevidenziale).toBe(
      resultSenza.contributiInps.imponibilePrevidenziale,
    );
  });

  it('deve ridurre il netto di €24 meno il risparmio fiscale', () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoEst: true,
    });

    const differenzaNetto = resultSenza.nettoAnnuo - resultCon.nettoAnnuo;
    const risparmio = fondo(resultCon, 'fondoEst')!.risparmioFiscaleStimato;
    expect(risparmio).toBeGreaterThan(0);
    expect(differenzaNetto).toBeCloseTo(CONTRIBUTO_FONDO_EST_2026 - risparmio, 2);
  });

  it('il costo aziendale deve includere €156 fondoEstDatore', () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
    });

    const resultCon = calc.calcolaStipendioNetto({
      ral: 25_000,
      mensilita: 13,
      tipoContratto: 'indeterminato',
      annoFiscale: 2026,
      regione: 'LO',
      comune: 'F205',
      fondoEst: true,
    });

    expect(fondo(resultCon, 'fondoEst')!.contributoDatore).toBe(156);
    // Più il contributo di solidarietà del 10% sui contributi di assistenza sanitaria
    expect(resultCon.costoAziendale - resultSenza.costoAziendale).toBeCloseTo(156 * 1.1, 2);
  });
});

describe('Borsa di Studio (Dottorato/Post-laurea)', () => {
  it('senza borsa, il campo borsaDiStudio deve essere null', () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.borsaDiStudio).toBeNull();
  });

  it('con borsa €16.243, il contributo GS borsista deve essere circa €1.896,30', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    expect(result.borsaDiStudio).not.toBeNull();
    // 16243 × 0.3503 / 3 ≈ 1896.30
    expect(result.borsaDiStudio!.contributoGestioneSeparataBorsista).toBeCloseTo(
      (16_243 * 0.3503) / 3,
      2,
    );
    expect(result.borsaDiStudio!.contributoGestioneSeparataEnte).toBeCloseTo(
      (16_243 * 0.3503 * 2) / 3,
      2,
    );
    expect(result.borsaDiStudio!.aliquotaGestioneSeparata).toBe(0.3503);
  });

  it("la borsa deve aumentare l'imponibile IRPEF complessivo", () => {
    const resultSenza = calc.calcolaStipendioNetto(baseInput);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    expect(resultCon.irpef.imponibileIrpef).toBeGreaterThan(resultSenza.irpef.imponibileIrpef);
    // La differenza deve essere pari all'imponibile borsa (lordo - contributo GS borsista)
    const imponibileBorsa = 16_243 - (16_243 * 0.3503) / 3;
    expect(resultCon.irpef.imponibileIrpef - resultSenza.irpef.imponibileIrpef).toBeCloseTo(
      imponibileBorsa,
      0,
    );
  });

  it('il netto totale deve aumentare (borsa netta positiva)', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseInput);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    expect(resultCon.nettoAnnuo).toBeGreaterThan(resultSenza.nettoAnnuo);
  });

  it("l'INPS ordinario (lavoro dipendente) non deve cambiare", () => {
    const resultSenza = calc.calcolaStipendioNetto(baseInput);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    expect(resultCon.contributiInps.totaleContributi).toBeCloseTo(
      resultSenza.contributiInps.totaleContributi,
      2,
    );
    expect(resultCon.contributiInps.imponibilePrevidenziale).toBe(
      resultSenza.contributiInps.imponibilePrevidenziale,
    );
  });

  it('il costo aziendale non deve cambiare con la borsa', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseInput);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    expect(resultCon.costoAziendale).toBeCloseTo(resultSenza.costoAziendale, 2);
  });

  it("l'imponibile IRPEF borsa deve essere lordo - contributo GS borsista", () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    const expectedImponibile = 16_243 - result.borsaDiStudio!.contributoGestioneSeparataBorsista;
    expect(result.borsaDiStudio!.imponibileIrpef).toBeCloseTo(expectedImponibile, 2);
  });

  it('il netto mensile borsa deve essere netto annuo / 12', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      borsaDiStudio: { importoAnnuo: 16_243 },
    });

    expect(result.borsaDiStudio!.nettoMensile).toBeCloseTo(
      result.borsaDiStudio!.nettoAnnuo / 12,
      2,
    );
  });
});

describe('Regime Impatriati (Rientro Cervelli)', () => {
  const regimiSenzaTetto = [
    ['precedente70', 0.7],
    ['precedente90Sud', 0.9],
    ['proroga50', 0.5],
    ['proroga90', 0.9],
    ['docentiRicercatori', 0.9],
  ] as const;

  const baseImpatriati: InputCalcoloStipendio = {
    ral: 50_000,
    mensilita: 13,
    tipoContratto: 'indeterminato',
    annoFiscale: 2026,
    regione: 'LO',
    comune: 'F205',
  };

  it.each([undefined, 'nessuno', false] as const)('nessuna esenzione con regime %s', (regime) => {
    const result = calc.calcolaStipendioNetto({ ...baseImpatriati, regimeImpatriati: regime });
    expect(result.regimeImpatriati).toBeNull();
  });

  it.each(['nuovo', true] as const)('regime 2024+ con esenzione 50% (%s)', (regime) => {
    const result = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: regime,
    });

    expect(result.regimeImpatriati).not.toBeNull();
    expect(result.regimeImpatriati!.percentualeEsenzione).toBe(0.5);
    expect(result.regimeImpatriati!.haFigliMinorenni).toBe(false);
  });

  it('con figli minorenni, esenzione deve essere 60%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
      regimeImpatriatiMinorenni: true,
    });

    expect(result.regimeImpatriati).not.toBeNull();
    expect(result.regimeImpatriati!.percentualeEsenzione).toBe(0.6);
    expect(result.regimeImpatriati!.haFigliMinorenni).toBe(true);
  });

  it("l'imponibile IRPEF deve essere ridotto del 50% (standard)", () => {
    const resultSenza = calc.calcolaStipendioNetto(baseImpatriati);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
    });

    // L'imponibile IRPEF senza regime = imponibilePrevidenziale - INPS
    // Con regime: solo il 50% di quel reddito entra nell'imponibile IRPEF
    const redditoLavoro =
      resultSenza.contributiInps.imponibilePrevidenziale -
      resultSenza.contributiInps.totaleContributi;

    expect(resultCon.irpef.imponibileIrpef).toBeCloseTo(redditoLavoro * 0.5, 0);
  });

  it("l'imponibile IRPEF deve essere ridotto del 60% (figli minorenni)", () => {
    const resultSenza = calc.calcolaStipendioNetto(baseImpatriati);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
      regimeImpatriatiMinorenni: true,
    });

    const redditoLavoro =
      resultSenza.contributiInps.imponibilePrevidenziale -
      resultSenza.contributiInps.totaleContributi;

    // Solo il 40% del reddito entra nell'imponibile (60% esente)
    expect(resultCon.irpef.imponibileIrpef).toBeCloseTo(redditoLavoro * 0.4, 0);
  });

  it('i contributi INPS NON devono essere ridotti dal regime', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseImpatriati);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
    });

    expect(resultCon.contributiInps.totaleContributi).toBeCloseTo(
      resultSenza.contributiInps.totaleContributi,
      2,
    );
    expect(resultCon.contributiInps.imponibilePrevidenziale).toBe(
      resultSenza.contributiInps.imponibilePrevidenziale,
    );
  });

  it('le addizionali devono essere ridotte dal regime', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseImpatriati);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
    });

    expect(resultCon.addizionali.totaleAddizionali).toBeLessThan(
      resultSenza.addizionali.totaleAddizionali,
    );
  });

  it('il netto annuo deve aumentare significativamente con il regime', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseImpatriati);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
    });

    // Con RAL 50k e regime 50%, il risparmio fiscale è molto significativo
    expect(resultCon.nettoAnnuo).toBeGreaterThan(resultSenza.nettoAnnuo);
    const differenza = resultCon.nettoAnnuo - resultSenza.nettoAnnuo;
    // Il risparmio deve essere nell'ordine di migliaia di euro
    expect(differenza).toBeGreaterThan(3_000);
  });

  it('il tetto di €600.000 limita il reddito agevolabile nel regime 2024+', () => {
    const resultAlto = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      ral: 800_000,
      regimeImpatriati: 'nuovo',
    });

    expect(resultAlto.regimeImpatriati).toMatchObject({
      redditoAgevolabile: 600_000,
      importoEsente: 300_000,
    });
  });

  it.each(regimiSenzaTetto)('%s esenta il reddito agevolabile senza tetto', (regime, quota) => {
    const input = { ...baseImpatriati, ral: 800_000 };
    const senza = calc.calcolaStipendioNetto(input);
    const conRegime = calc.calcolaStipendioNetto({
      ...input,
      regimeImpatriati: regime,
      regimeImpatriatiMinorenni: true,
    });

    const redditoAgevolabile = senza.irpef.imponibileIrpef;
    expect(redditoAgevolabile).toBeGreaterThan(600_000);
    expect(conRegime.regimeImpatriati).toEqual({
      regime,
      percentualeEsenzione: quota,
      redditoAgevolabile,
      importoEsente: redditoAgevolabile * quota,
      haFigliMinorenni: false,
    });
    expect(conRegime.contributiInps).toEqual(senza.contributiInps);
    expect(conRegime.irpef.imponibileIrpef).toBeCloseTo(redditoAgevolabile * (1 - quota), 2);
    expect(conRegime.addizionali.totaleAddizionali).toBeLessThan(
      senza.addizionali.totaleAddizionali,
    );
    expect(conRegime.bustePaga.aggiuntiva!.imponibileIrpef).toBeCloseTo(
      senza.bustePaga.aggiuntiva!.imponibileIrpef * (1 - quota),
      2,
    );
  });

  it.each(regimiSenzaTetto)('%s include la quota esente nel cuneo fiscale', (regime, quota) => {
    const result = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      ral: 12_000,
      regimeImpatriati: regime,
    });

    // €10.897,20 prima dell'esenzione: fascia del 5,3%, applicata al reddito imponibile.
    expect(result.cuneoFiscale.percentualeIndennita).toBe(0.053);
    expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(10_897.2 * (1 - quota) * 0.053, 2);
  });

  it.each(regimiSenzaTetto)('%s include la quota esente nelle soglie dei bonus', (regime) => {
    const input = {
      ...baseImpatriati,
      ral: 25_000,
      rateDetrazioniFinoAl2021: 3_000,
      regimeImpatriati: regime,
    };
    const alLimite = calc.calcolaStipendioNetto({ ...input, altriRedditi: 5_297.5 });
    const oltre28mila = calc.calcolaStipendioNetto({ ...input, altriRedditi: 5_297.51 });
    const oltre40mila = calc.calcolaStipendioNetto({ ...input, altriRedditi: 17_297.51 });

    expect(alLimite.trattamentoIntegrativo.importo).toBe(1_200);
    expect(oltre28mila.trattamentoIntegrativo.importo).toBe(0);
    expect(oltre28mila.cuneoFiscale.detrazioneAggiuntiva).toBe(1_000);
    expect(oltre40mila.cuneoFiscale.spettaDetrazione).toBe(false);
  });

  it('il regime è compatibile con Fondo Mario Negri', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      ral: 80_000,
      regimeImpatriati: true,
      fondoMarioNegri: true,
    });

    expect(result.regimeImpatriati).not.toBeNull();
    expect(fondo(result, 'fondoMarioNegri')).toBeDefined();

    // Il Fondo Negri riduce il reddito PRIMA della riduzione impatriati
    const redditoLavoroPre =
      result.contributiInps.imponibilePrevidenziale -
      result.contributiInps.totaleContributi -
      fondo(result, 'fondoMarioNegri')!.contributoAnnuo;

    expect(result.regimeImpatriati!.redditoAgevolabile).toBeCloseTo(redditoLavoroPre, 0);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(redditoLavoroPre * 0.5, 0);
  });

  it("l'esenzione 60% con figli produce netto superiore alla 50%", () => {
    const result50 = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
    });
    const result60 = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
      regimeImpatriatiMinorenni: true,
    });

    expect(result60.nettoAnnuo).toBeGreaterThan(result50.nettoAnnuo);
  });

  it("l'importo esente deve essere coerente con percentuale e reddito", () => {
    const result = calc.calcolaStipendioNetto({
      ...baseImpatriati,
      regimeImpatriati: true,
    });

    expect(result.regimeImpatriati).not.toBeNull();
    const atteso =
      result.regimeImpatriati!.redditoAgevolabile * result.regimeImpatriati!.percentualeEsenzione;
    expect(result.regimeImpatriati!.importoEsente).toBeCloseTo(atteso, 2);
  });
});

describe('Cuneo fiscale con regime impatriati', () => {
  it.each([false, true])(
    'RAL 50k: nessun cuneo fiscale anche con esenzione impatriati (minorenni: %s)',
    (regimeImpatriatiMinorenni) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 50_000,
        regimeImpatriati: true,
        regimeImpatriatiMinorenni,
      });

      expect(result.cuneoFiscale.spettaIndennita).toBe(false);
      expect(result.cuneoFiscale.spettaDetrazione).toBe(false);
      expect(result.cuneoFiscale.indennitaEsente).toBe(0);
      expect(result.cuneoFiscale.detrazioneAggiuntiva).toBe(0);
    },
  );

  it.each([false, true])(
    'RAL 38k: detrazione in decalage sul reddito comprensivo della quota esente (minorenni: %s)',
    (regimeImpatriatiMinorenni) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 38_000,
        regimeImpatriati: true,
        regimeImpatriatiMinorenni,
      });

      // Reddito prima dell'esenzione: €38.000 - €3.492,20 = €34.507,80.
      expect(result.cuneoFiscale.spettaIndennita).toBe(false);
      expect(result.cuneoFiscale.spettaDetrazione).toBe(true);
      expect(result.cuneoFiscale.detrazioneAggiuntiva).toBeCloseTo(686.525, 2);
    },
  );

  it.each([
    { regimeImpatriatiMinorenni: false, quotaImponibile: 5_448.6 },
    { regimeImpatriatiMinorenni: true, quotaImponibile: 4_358.88 },
  ])(
    "RAL 12k: fascia dell'indennità sul reddito comprensivo della quota esente, importo sulla quota imponibile (minorenni: $regimeImpatriatiMinorenni)",
    ({ regimeImpatriatiMinorenni, quotaImponibile }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 12_000,
        regimeImpatriati: true,
        regimeImpatriatiMinorenni,
      });

      // Reddito prima dell'esenzione: €12.000 - €1.102,80 = €10.897,20, fascia 5,3%.
      // Sulla sola quota imponibile la fascia sarebbe 7,1%.
      // Circ. AdE 4/E/2025, esempio 3: la percentuale si applica alla sola quota imponibile.
      expect(result.cuneoFiscale.spettaIndennita).toBe(true);
      expect(result.cuneoFiscale.spettaDetrazione).toBe(false);
      expect(result.cuneoFiscale.percentualeIndennita).toBe(0.053);
      expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(quotaImponibile * 0.053, 2);
    },
  );

  it('gli altri redditi concorrono alla soglia insieme alla quota esente impatriati', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      altriRedditi: 14_000,
      regimeImpatriati: true,
    });

    // Reddito complessivo per il cuneo: €27.243 + €14.000 = €41.243.
    expect(result.cuneoFiscale.spettaIndennita).toBe(false);
    expect(result.cuneoFiscale.spettaDetrazione).toBe(false);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBe(0);
  });
});

describe('Fondo Pensione Integrativo (Previdenza Complementare)', () => {
  const LIMITE_DEDUCIBILITA = 5_300;

  it('senza fondoPensioneIntegrativo, il campo deve essere null', () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.fondoPensioneIntegrativo).toBeNull();
  });

  describe('Scenario: RAL 30k, contributo lavoratore 1%, datore 1.5%', () => {
    // Contributo lavoratore = 30000 * 1% = 300
    // Contributo datore = 30000 * 1.5% = 450
    // Totale = 750, sotto il limite → deduzione = 750
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 1,
        ralLavoratore: 30_000,
        contributoDatoreLavoro: 1.5,
        ralDatoreLavoro: 30_000,
      },
    });

    it('il contributo lavoratore annuo deve essere €300', () => {
      expect(result.fondoPensioneIntegrativo).not.toBeNull();
      expect(result.fondoPensioneIntegrativo!.contributoLavoratoreAnnuo).toBeCloseTo(300, 2);
    });

    it('il contributo lavoratore mensile deve essere €25', () => {
      expect(result.fondoPensioneIntegrativo!.contributoLavoratoreMensile).toBeCloseTo(25, 2);
    });

    it('il contributo datore annuo deve essere €450', () => {
      expect(result.fondoPensioneIntegrativo!.contributoDatoreLavoroAnnuo).toBeCloseTo(450, 2);
    });

    it('il totale contributi deve essere €750', () => {
      expect(result.fondoPensioneIntegrativo!.totaleContributi).toBeCloseTo(750, 2);
    });

    it('la deduzione effettiva deve essere €750 (sotto il limite)', () => {
      expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(750, 2);
    });

    it("l'eccedenza non deducibile deve essere 0", () => {
      expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBe(0);
    });

    it("l'imponibile IRPEF deve essere ridotto solo del contributo lavoratore (€300)", () => {
      // Il contributo datore è reddito (Art. 51 TUIR) ma anche deducibile (Art. 10 TUIR):
      // viene aggiunto e poi dedotto → effetto netto zero sull'imponibile.
      // Solo il contributo lavoratore riduce effettivamente l'imponibile.
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
      });
      const differenza = resultSenza.irpef.imponibileIrpef - result.irpef.imponibileIrpef;
      expect(differenza).toBeCloseTo(300, 2);
    });
  });

  describe('Scenario: RAL 100k, contributo lavoratore 3%, datore 3% (eccede il limite)', () => {
    // Contributo lavoratore = 100000 * 3% = 3000
    // Contributo datore = 100000 * 3% = 3000
    // Totale = 6000 > 5164.57 → deduzione = 5164.57, eccedenza = 835.43
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 100_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 3,
        ralLavoratore: 100_000,
        contributoDatoreLavoro: 3,
        ralDatoreLavoro: 100_000,
      },
    });

    it('il totale contributi deve essere €6000', () => {
      expect(result.fondoPensioneIntegrativo).not.toBeNull();
      expect(result.fondoPensioneIntegrativo!.totaleContributi).toBeCloseTo(6_000, 2);
    });

    it('la deduzione effettiva deve essere limitata a €5.164,57', () => {
      expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(
        LIMITE_DEDUCIBILITA,
        2,
      );
    });

    it("l'eccedenza non deducibile deve essere €835,43", () => {
      expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBeCloseTo(
        6_000 - LIMITE_DEDUCIBILITA,
        2,
      );
    });

    it("l'imponibile IRPEF deve essere ridotto di deduzione - contributo datore", () => {
      // Contributo datore (3000) è aggiunto come reddito e poi dedotto.
      // Riduzione netta imponibile = deduzione (5300) - contributoDatore (3000) = 2300
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 100_000,
      });
      const differenza = resultSenza.irpef.imponibileIrpef - result.irpef.imponibileIrpef;
      expect(differenza).toBeCloseTo(LIMITE_DEDUCIBILITA - 3_000, 2);
    });
  });

  it("l'imponibile previdenziale INPS non deve essere ridotto", () => {
    const resultSenza = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
    });
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
      fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 40_000 },
    });

    expect(resultCon.contributiInps.imponibilePrevidenziale).toBe(
      resultSenza.contributiInps.imponibilePrevidenziale,
    );
  });

  it('il risparmio fiscale include addizionali e decalage di detrazioni e cuneo', () => {
    // RAL 40k → imponibile IRPEF ~36k: oltre al 33% IRPEF, la deduzione recupera detrazione
    // lavoro (1.910/22.000) e detrazione cuneo (1.000/8.000) e riduce le addizionali
    // (Lombardia 1,72% nello scaglione 28-50k, Milano 0,8%)
    const senza = calc.calcolaStipendioNetto({ ...baseInput, ral: 40_000 });
    const con = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
      fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 40_000 },
    });
    const caricoFiscale = (r: OutputCalcoloStipendio) =>
      r.irpefFinale + r.addizionali.totaleAddizionali - r.totaleBonus;

    expect(con.fondoPensioneIntegrativo).not.toBeNull();
    const deduzione = con.fondoPensioneIntegrativo!.deduzioneEffettiva;
    const risparmio = con.fondoPensioneIntegrativo!.risparmoFiscaleStimato;
    expect(risparmio).toBeCloseTo(caricoFiscale(senza) - caricoFiscale(con), 6);
    expect(risparmio).toBeGreaterThan(deduzione * 0.33);
    expect(risparmio / deduzione).toBeCloseTo(
      0.33 + 1_910 / 22_000 + 1_000 / 8_000 + 0.0172 + 0.008,
      3,
    );
  });

  it('il risparmio fiscale è ripartito tra Fondo Negri e fondo pensione in proporzione', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
      fondoMarioNegri: true,
      fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 80_000 },
    });
    const negri = fondo(result, 'fondoMarioNegri')!;
    const previdenza = result.fondoPensioneIntegrativo!;
    expect(negri.risparmioFiscaleStimato / negri.contributoAnnuo).toBeCloseTo(
      previdenza.risparmoFiscaleStimato / previdenza.deduzioneEffettiva,
      6,
    );
  });

  it('il contributo datore non deve modificare il netto (entro il cap)', () => {
    // Il contributo datore è reddito (Art. 51 TUIR) ma deducibile (Art. 10 TUIR):
    // aggiunto e poi dedotto → effetto netto zero. Il netto non cambia.
    const resultSoloLavoratore = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
      fondoPensioneIntegrativo: { contributoLavoratore: 1, ralLavoratore: 40_000 },
    });

    const resultConDatore = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 1,
        ralLavoratore: 40_000,
        contributoDatoreLavoro: 1,
        ralDatoreLavoro: 40_000,
      },
    });

    expect(resultConDatore.nettoAnnuo).toBeCloseTo(resultSoloLavoratore.nettoAnnuo, 2);
  });

  it('senza contributo datore, solo il contributo lavoratore è deducibile', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 50_000,
      fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 50_000 },
    });

    expect(result.fondoPensioneIntegrativo).not.toBeNull();
    expect(result.fondoPensioneIntegrativo!.contributoDatoreLavoroAnnuo).toBe(0);
    // Contributo lavoratore = 50000 * 2% = 1000 (sotto il limite)
    expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(1_000, 2);
  });

  it('può coesistere con Fondo Mario Negri', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
      fondoMarioNegri: true,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 1,
        ralLavoratore: 80_000,
        contributoDatoreLavoro: 1,
        ralDatoreLavoro: 80_000,
      },
    });

    expect(fondo(result, 'fondoMarioNegri')).toBeDefined();
    expect(result.fondoPensioneIntegrativo).not.toBeNull();

    // Entrambe le deduzioni devono ridurre l'imponibile
    const resultSenza = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
    });

    expect(result.irpef.imponibileIrpef).toBeLessThan(resultSenza.irpef.imponibileIrpef);
  });

  it('il Fondo Negri (fondo in squilibrio) riduce il plafond di deducibilità', () => {
    // Senza Fondo Negri: cap pieno = €5.300
    const resultSenza = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 5,
        ralLavoratore: 80_000,
        contributoDatoreLavoro: 2,
        ralDatoreLavoro: 80_000,
      },
    });

    // Con Fondo Negri: cap residuo = 5300 - 1184.49 = 4115.51
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
      fondoMarioNegri: true,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 5,
        ralLavoratore: 80_000,
        contributoDatoreLavoro: 2,
        ralDatoreLavoro: 80_000,
      },
    });

    expect(resultSenza.fondoPensioneIntegrativo).not.toBeNull();
    expect(resultCon.fondoPensioneIntegrativo).not.toBeNull();

    // Senza Negri: contributi = 80000 * 7% = 5600, deduzione = min(5600, 5300) = 5300
    expect(resultSenza.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(
      LIMITE_DEDUCIBILITA,
      2,
    );

    // Con Negri: contributi = 5600, cap residuo = 5300 - 1184.49 = 4115.51
    const capResiduo = LIMITE_DEDUCIBILITA - CONTRIBUTO_FONDO_NEGRI_2026;
    expect(resultCon.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(capResiduo, 2);

    // L'eccedenza con Negri deve essere maggiore
    expect(resultCon.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBeGreaterThan(
      resultSenza.fondoPensioneIntegrativo!.eccedenzaNonDeducibile,
    );
  });

  describe('con contributo EBITEMP (lavoratori somministrati)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 1,
        ralLavoratore: 30_000,
        contributoDatoreLavoro: 1,
        ralDatoreLavoro: 30_000,
        contributoEbitemp: 2,
        ralEbitemp: 30_000,
      },
    });

    it('il contributo EBITEMP annuo deve essere €600', () => {
      expect(result.fondoPensioneIntegrativo).not.toBeNull();
      expect(result.fondoPensioneIntegrativo!.contributoEbitempAnnuo).toBeCloseTo(600, 2);
    });

    it('il totale contributi deve includere EBITEMP (€300 + €300 + €600 = €1200)', () => {
      expect(result.fondoPensioneIntegrativo!.totaleContributi).toBeCloseTo(1_200, 2);
    });

    it('la deduzione effettiva deve essere €1200 (sotto il limite)', () => {
      expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(1_200, 2);
    });

    it('il contributo EBITEMP non deve essere trattenuta dal netto (come contributo datore)', () => {
      // Solo il contributo lavoratore (€300) è trattenuta reale
      const resultSenzaEbitemp = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 1,
          ralLavoratore: 30_000,
          contributoDatoreLavoro: 1,
          ralDatoreLavoro: 30_000,
        },
      });

      // Il netto con EBITEMP deve essere >= netto senza, perché EBITEMP
      // aumenta la deduzione (risparmio fiscale) senza aggiungere trattenute
      expect(result.nettoAnnuo).toBeGreaterThanOrEqual(resultSenzaEbitemp.nettoAnnuo);
    });
  });

  it('EBITEMP deve concorrere al cap di deducibilità', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 100_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 2,
        ralLavoratore: 100_000,
        contributoDatoreLavoro: 2,
        ralDatoreLavoro: 100_000,
        contributoEbitemp: 2,
        ralEbitemp: 100_000,
      },
    });

    expect(result.fondoPensioneIntegrativo).not.toBeNull();
    // Totale = 2000 + 2000 + 2000 = 6000
    expect(result.fondoPensioneIntegrativo!.totaleContributi).toBeCloseTo(6_000, 2);
    // Cap a 5300
    expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(LIMITE_DEDUCIBILITA, 2);
    expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBeCloseTo(
      6_000 - LIMITE_DEDUCIBILITA,
      2,
    );
  });

  it('senza contributoEbitemp, il campo contributoEbitempAnnuo deve essere 0', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 1,
        ralLavoratore: 30_000,
      },
    });

    expect(result.fondoPensioneIntegrativo).not.toBeNull();
    expect(result.fondoPensioneIntegrativo!.contributoEbitempAnnuo).toBe(0);
  });

  describe('cap condiviso con contributo welfare al fondo pensione', () => {
    it('contributo welfare condivide il cap €5.300 con contributi %', () => {
      // Contributo % lavoratore: 30k * 2% = 600
      // Contributo welfare: 3000
      // Totale: 3600 < 5300 → tutto deducibile
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 30_000 },
        benefitNonTassati: { previdenzaComplementare: 3_000 },
      });
      expect(result.fondoPensioneIntegrativo).not.toBeNull();
      expect(result.fondoPensioneIntegrativo!.contributoWelfareAnnuo).toBe(3_000);
      expect(result.fondoPensioneIntegrativo!.totaleContributi).toBeCloseTo(3_600, 2);
      expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(3_600, 2);
      expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBe(0);
    });

    it('contributo welfare + contributi % > €5.300: eccedenza non deducibile', () => {
      // Contributo % lavoratore: 30k * 2% = 600
      // Contributo welfare: 5000
      // Totale: 5600 > 5300 → eccedenza 300
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 30_000 },
        benefitNonTassati: { previdenzaComplementare: 5_000 },
      });
      expect(result.fondoPensioneIntegrativo!.totaleContributi).toBeCloseTo(5_600, 2);
      expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBeCloseTo(5_300, 2);
      expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBeCloseTo(300, 2);
    });

    it('solo contributo welfare (senza sezione %): crea dettaglio fondo pensione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        benefitNonTassati: { previdenzaComplementare: 2_000 },
      });
      expect(result.fondoPensioneIntegrativo).not.toBeNull();
      expect(result.fondoPensioneIntegrativo!.contributoLavoratoreAnnuo).toBe(0);
      expect(result.fondoPensioneIntegrativo!.contributoWelfareAnnuo).toBe(2_000);
      expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBe(2_000);
    });

    it('contributo welfare va in costo aziendale come fondo, non come welfare', () => {
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
      });
      const resultCon = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        benefitNonTassati: { previdenzaComplementare: 3_000 },
      });
      // Più il contributo di solidarietà del 10% sui contributi al fondo pensione
      expect(resultCon.costoAziendale).toBeCloseTo(resultSenza.costoAziendale + 3_000 * 1.1, 2);
      expect(entrateDi(resultCon, 'welfare')).toBe(0);
      expect(entrateDi(resultCon, 'fondi')).toBeCloseTo(3_000, 2);
    });

    it('contributo welfare entro il plafond non è una trattenuta e non cambia il netto', () => {
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
      });
      const resultCon = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        benefitNonTassati: { previdenzaComplementare: 2_000 },
      });
      // Reddito +2.000 e deduzione −2.000: effetto netto zero
      expect(resultCon.nettoAnnuo).toBeCloseTo(resultSenza.nettoAnnuo, 2);
      expect(resultCon.ripartizione.trattenute.some((v) => v.descrizione.includes('welfare'))).toBe(
        false,
      );
    });

    it('contributo welfare oltre il plafond: la sola eccedenza è tassata', () => {
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
      });
      const resultCon = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        benefitNonTassati: { previdenzaComplementare: 6_000 },
      });
      expect(resultCon.irpef.imponibileIrpef).toBeCloseTo(
        resultSenza.irpef.imponibileIrpef + 700,
        2,
      );
      expect(resultCon.nettoAnnuo).toBeLessThan(resultSenza.nettoAnnuo);
    });
  });

  describe('Ripartizione contributo per mensilità', () => {
    it('senza flag, il contributo mensile è diviso per 12', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 1,
          ralLavoratore: 30_000,
        },
      });
      // 30000 * 1% = 300 annuo → 300/12 = 25
      expect(result.fondoPensioneIntegrativo!.contributoLavoratoreMensile).toBeCloseTo(25, 2);
    });

    it('con ripartizionePerMensilita, il contributo mensile è diviso per il numero di mensilità', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 1,
          ralLavoratore: 30_000,
          ripartizionePerMensilita: true,
        },
      });
      // 30000 * 1% = 300 annuo → 300/13 ≈ 23.08
      expect(result.fondoPensioneIntegrativo!.contributoLavoratoreMensile).toBeCloseTo(300 / 13, 2);
    });

    it('con 14 mensilità, il contributo mensile è diviso per 14', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 42_000,
        mensilita: 14,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 2,
          ralLavoratore: 42_000,
          ripartizionePerMensilita: true,
        },
      });
      // 42000 * 2% = 840 annuo → 840/14 = 60
      expect(result.fondoPensioneIntegrativo!.contributoLavoratoreMensile).toBeCloseTo(60, 2);
    });

    it('il contributo annuo non cambia con ripartizionePerMensilita', () => {
      const resultSenza = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 1,
          ralLavoratore: 30_000,
        },
      });
      const resultCon = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 1,
          ralLavoratore: 30_000,
          ripartizionePerMensilita: true,
        },
      });
      expect(resultCon.fondoPensioneIntegrativo!.contributoLavoratoreAnnuo).toBeCloseTo(
        resultSenza.fondoPensioneIntegrativo!.contributoLavoratoreAnnuo,
        2,
      );
    });
  });
});

// ============================================================================
// CONTRIBUTI INPS
// ============================================================================

describe('Contributi INPS', () => {
  it('indeterminato senza CIGS: aliquota 9.19%', () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.contributiInps.aliquotaApplicata).toBe(0.0919);
    expect(result.contributiInps.contributiBase).toBeCloseTo(25_000 * 0.0919, 2);
    expect(result.contributiInps.contributoAggiuntivo).toBe(0);
    expect(result.contributiInps.totaleContributi).toBeCloseTo(25_000 * 0.0919, 2);
  });

  it('apprendistato: aliquota 5.84%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      tipoContratto: 'apprendistato',
    });
    expect(result.contributiInps.aliquotaApplicata).toBe(0.0584);
    expect(result.contributiInps.contributiBase).toBeCloseTo(25_000 * 0.0584, 2);
  });

  it('indeterminato con CIGS: aliquota 9.49%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      aziendaConCigs: true,
    });
    expect(result.contributiInps.aliquotaApplicata).toBe(0.0949);
    expect(result.contributiInps.contributiBase).toBeCloseTo(25_000 * 0.0949, 2);
  });

  it('contributo aggiuntivo 1% per imponibile > €56.224', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 60_000,
    });
    expect(result.contributiInps.contributoAggiuntivo).toBeCloseTo((60_000 - 56_224) * 0.01, 2);
    expect(result.contributiInps.totaleContributi).toBeCloseTo(
      60_000 * 0.0919 + (60_000 - 56_224) * 0.01,
      2,
    );
  });

  it.each([55_000, 56_000, 56_224])('nessun contributo aggiuntivo per imponibile €%d', (ral) => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral,
    });
    expect(result.contributiInps.contributoAggiuntivo).toBe(0);
  });

  it('contributo aggiuntivo solo sulla quota oltre la soglia 2026', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 56_225,
    });
    expect(result.contributiInps.contributoAggiuntivo).toBeCloseTo(0.01, 2);
  });

  it.each([121_000, 122_295])('post-1996: imponibile €%d entro il massimale 2026', (ral) => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral,
      iscrittoPost1996: true,
    });
    expect(result.contributiInps.imponibilePrevidenziale).toBe(ral);
    expect(result.contributiInps.contributiBase).toBeCloseTo(ral * 0.0919, 2);
  });

  it.each([122_296, 150_000])(
    'massimale INPS post-1996: imponibile capped a €122.295 (RAL %d)',
    (ral) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral,
        iscrittoPost1996: true,
      });
      expect(result.contributiInps.imponibilePrevidenziale).toBe(122_295);
      expect(result.contributiInps.contributiBase).toBeCloseTo(122_295 * 0.0919, 2);
      expect(result.contributiInps.contributoAggiuntivo).toBeCloseTo(660.71, 2);
    },
  );

  it('pre-1996: nessun massimale', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 150_000,
      iscrittoPost1996: false,
    });
    expect(result.contributiInps.imponibilePrevidenziale).toBe(150_000);
    expect(result.contributiInps.contributiBase).toBeCloseTo(150_000 * 0.0919, 2);
  });

  it("l'imponibile previdenziale include fringe benefit sopra soglia", () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: { buoniAcquisto: 1500 },
    });
    // buoniAcquisto 1500 > soglia 1000 → tassabile → imponibile = RAL + 1500
    expect(result.contributiInps.imponibilePrevidenziale).toBe(25_000 + 1_500);
  });
});

// ============================================================================
// RIMBORSO AFFITTO NEOASSUNTI 2025 (L. 207/2024, art. 1, c. 386-389)
// ============================================================================

describe('Rimborso affitto neoassunti 2025 (L. 207/2024, c. 386-389)', () => {
  const ALIQUOTA_INPS = 0.0919;
  const base = calc.calcolaStipendioNetto(baseInput);
  const conRimborso = (importo: number, requisiti = true) =>
    calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsoAffittoNeoassunto: { importo, requisiti },
    });
  const vociAffitto = (result: OutputCalcoloStipendio) =>
    result.ripartizione.entrate.filter((voce) => voce.categoria === 'affittoNeoassunto');

  it("entro €5.000 è esente da IRPEF ma entra per intero nell'imponibile INPS", () => {
    const result = conRimborso(4_000);
    expect(result.rimborsoAffittoNeoassunto).toEqual({
      importo: 4_000,
      requisiti: true,
      limiteEsenzione: 5_000,
      importoEsente: 4_000,
      importoImponibile: 0,
    });
    // Comma 386: la non concorrenza al reddito non rileva ai fini contributivi
    expect(result.contributiInps.imponibilePrevidenziale).toBe(25_000 + 4_000);
    expect(result.contributiInps.totaleContributi).toBeCloseTo(29_000 * ALIQUOTA_INPS, 2);
    // L'imponibile IRPEF scende solo dei contributi INPS pagati sul rimborso
    expect(result.irpef.imponibileIrpef).toBeCloseTo(
      base.irpef.imponibileIrpef - 4_000 * ALIQUOTA_INPS,
      2,
    );
  });

  it("il limite di €5.000 è una franchigia: solo l'eccedenza è imponibile IRPEF", () => {
    const result = conRimborso(6_500);
    expect(result.rimborsoAffittoNeoassunto?.importoEsente).toBe(5_000);
    expect(result.rimborsoAffittoNeoassunto?.importoImponibile).toBe(1_500);
    expect(result.contributiInps.imponibilePrevidenziale).toBe(25_000 + 6_500);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(
      base.irpef.imponibileIrpef + 1_500 - 6_500 * ALIQUOTA_INPS,
      2,
    );
  });

  it("senza i requisiti del comma 387 l'intero importo è imponibile", () => {
    const result = conRimborso(4_000, false);
    expect(result.rimborsoAffittoNeoassunto?.requisiti).toBe(false);
    expect(result.rimborsoAffittoNeoassunto?.importoEsente).toBe(0);
    expect(result.rimborsoAffittoNeoassunto?.importoImponibile).toBe(4_000);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(
      base.irpef.imponibileIrpef + 4_000 - 4_000 * ALIQUOTA_INPS,
      2,
    );
    expect(vociAffitto(result)).toEqual([
      {
        descrizione: 'Affitto neoassunto imponibile',
        importo: 4_000,
        categoria: 'affittoNeoassunto',
        pagatore: 'datore',
        destinazione: 'netto',
      },
    ]);
    expect(result.nettoAnnuo).toBeGreaterThan(base.nettoAnnuo);
  });

  it('non concorre alla soglia fringe benefit e si cumula con il rimborso affitto ordinario', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: { rimborsoAffitto: 900 },
      rimborsoAffittoNeoassunto: { importo: 5_000, requisiti: true },
    });
    // Circ. AdE 4/E/2025, par. 2.7: le due agevolazioni sono autonome e cumulabili
    expect(result.fringeBenefit.sogliaSuperata).toBe(false);
    expect(result.fringeBenefit.valoreEsente).toBe(900);
    expect(result.rimborsoAffittoNeoassunto?.importoEsente).toBe(5_000);
    expect(result.contributiInps.imponibilePrevidenziale).toBe(25_000 + 5_000);
    expect(result.totalePercepito).toBeCloseTo(result.nettoAnnuo + 900 + 5_000, 6);
  });

  it('è una voce esente pagata dal datore: nel costo aziendale e nel percepito', () => {
    const result = conRimborso(6_000);
    expect(vociAffitto(result)).toEqual([
      {
        descrizione: 'Affitto neoassunto imponibile',
        importo: 1_000,
        categoria: 'affittoNeoassunto',
        pagatore: 'datore',
        destinazione: 'netto',
      },
      {
        descrizione: 'Affitto neoassunto esente',
        importo: 5_000,
        categoria: 'affittoNeoassunto',
        pagatore: 'datore',
        destinazione: 'esente',
      },
    ]);
    // Il datore paga i contributi sull'intero rimborso, quota esente compresa
    const contributiDatoreInPiu =
      result.contributiDatore.contributiInpsLordi - base.contributiDatore.contributiInpsLordi;
    expect(contributiDatoreInPiu).toBeCloseTo(6_000 * result.contributiDatore.aliquotaInps, 2);
    // Lo 0,50% IVS versato sul rimborso si recupera sul TFR
    const recuperoTfrInPiu =
      result.contributiDatore.riduzioneTfr - base.contributiDatore.riduzioneTfr;
    expect(recuperoTfrInPiu).toBeCloseTo(6_000 * 0.005, 2);
    expect(result.costoAziendale - base.costoAziendale).toBeCloseTo(
      6_000 + contributiDatoreInPiu - recuperoTfrInPiu,
      2,
    );
    expect(result.totalePercepito).toBeCloseTo(result.nettoAnnuo + 5_000, 6);
    expect(result.nettoMensilePercepito).toBeCloseTo(result.nettoMensile + 5_000 / 12, 6);
  });

  it('la quota esente riduce il netto in busta dei soli contributi INPS', () => {
    const result = conRimborso(4_000);
    const riduzioneNetto = base.nettoAnnuo - result.nettoAnnuo;
    // I contributi in più abbassano a loro volta IRPEF e addizionali
    expect(riduzioneNetto).toBeGreaterThan(0);
    expect(riduzioneNetto).toBeLessThan(4_000 * ALIQUOTA_INPS);
    expect(result.totalePercepito).toBeCloseTo(base.totalePercepito + 4_000 - riduzioneNetto, 6);
  });

  it.each([0, -100])('importo %d: nessun dettaglio e nessuna voce', (importo) => {
    const result = conRimborso(importo);
    expect(result.rimborsoAffittoNeoassunto).toBeNull();
    expect(vociAffitto(result)).toEqual([]);
    expect(result.nettoAnnuo).toBe(base.nettoAnnuo);
    expect(result.costoAziendale).toBe(base.costoAziendale);
  });

  it('non si applica alla borsa di studio come contratto', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      tipoContratto: 'borsaDiStudio',
      rimborsoAffittoNeoassunto: { importo: 4_000, requisiti: true },
    });
    expect(result.rimborsoAffittoNeoassunto).toBeNull();
  });
});

// ============================================================================
// IRPEF SCAGLIONI
// ============================================================================

describe('IRPEF scaglioni', () => {
  it('reddito nel solo primo scaglione (≤28k): solo aliquota 23%', () => {
    const result = calc.calcolaStipendioNetto(baseInput); // RAL 25k → reddito ~22.7k
    expect(result.irpef.dettaglioScaglioni.length).toBe(1);
    expect(result.irpef.dettaglioScaglioni[0].aliquota).toBe(0.23);
  });

  it('reddito che attraversa due scaglioni (28k-50k): 23% + 33%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
    });
    expect(result.irpef.dettaglioScaglioni.length).toBe(2);
    expect(result.irpef.dettaglioScaglioni[0].aliquota).toBe(0.23);
    expect(result.irpef.dettaglioScaglioni[0].imponibileScaglione).toBe(28_000);
    expect(result.irpef.dettaglioScaglioni[1].aliquota).toBe(0.33);
  });

  it('reddito che attraversa tutti e tre gli scaglioni (>50k): 23% + 33% + 43%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
    });
    expect(result.irpef.dettaglioScaglioni.length).toBe(3);
    expect(result.irpef.dettaglioScaglioni[0].imponibileScaglione).toBe(28_000);
    expect(result.irpef.dettaglioScaglioni[1].imponibileScaglione).toBe(22_000);
    expect(result.irpef.dettaglioScaglioni[2].aliquota).toBe(0.43);
  });

  it('irpefLorda = somma di tutte le imposte degli scaglioni', () => {
    for (const ral of [15_000, 25_000, 40_000, 60_000, 80_000, 120_000]) {
      const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
      const somma = result.irpef.dettaglioScaglioni.reduce((acc, s) => acc + s.impostaScaglione, 0);
      expect(result.irpef.irpefLorda).toBeCloseTo(somma, 2);
    }
  });

  it("l'imponibile IRPEF è RAL meno contributi INPS (caso base)", () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.irpef.imponibileIrpef).toBeCloseTo(
      baseInput.ral - result.contributiInps.totaleContributi,
      2,
    );
  });
});

// ============================================================================
// DETRAZIONI LAVORO DIPENDENTE
// ============================================================================

describe('Detrazioni lavoro dipendente', () => {
  it('reddito ≤ 15k: detrazione fissa €1.955 (indeterminato)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 15_000,
    });
    expect(result.detrazioniLavoro.detrazioneTeorica).toBe(1_955);
  });

  it.each([
    { tipoContratto: 'determinato', minimo: 1_380 },
    { tipoContratto: 'indeterminato', minimo: 690 },
    { tipoContratto: 'apprendistato', minimo: 690 },
  ] as const)(
    '90 giorni, $tipoContratto: minimo annuo di €$minimo',
    ({ tipoContratto, minimo }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 7_000,
        tipoContratto,
        giorniLavorati: 90,
      });
      expect(result.detrazioniLavoro.detrazioneTeorica).toBe(1_955);
      expect(result.detrazioniLavoro.detrazioneEffettiva).toBe(minimo);
      expect(result.irpefFinale).toBeCloseTo(result.irpef.irpefLorda - minimo, 2);
    },
  );

  it('tempo determinato per 90 giorni: il sostituto ragguaglia anche il minimo', () => {
    const input = {
      ...baseInput,
      ral: 7_000,
      giorniLavorati: 90,
      tipoContratto: 'determinato',
    } as const;
    const annuo = calc.calcolaStipendioNetto(input);
    const result = calc.calcolaStipendioNetto({
      ...input,
      ragguagliaMinimoDetrazioneLavoro: true,
    });
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(482.05, 2);
    expect(result.irpefFinale - annuo.irpefFinale).toBeCloseTo(1_380 - 482.05, 2);
    expect(result.bustePaga.ordinaria.irpef).toBeGreaterThan(annuo.bustePaga.ordinaria.irpef);
  });

  it('la detrazione si usa fino a capienza dell’IRPEF lorda', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 2_000,
      giorniLavorati: 90,
      tipoContratto: 'determinato',
    });
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBe(1_380);
    expect(result.irpef.irpefLorda).toBeCloseTo(417.73, 2);
    expect(result.irpefFinale).toBe(0);
    expect(result.addizionali.totaleAddizionali).toBe(0);
    expect(result.trattamentoIntegrativo.importo).toBe(0);
  });

  it('a €15.000 spetta il minimo; oltre la soglia si usa il ragguaglio ordinario', () => {
    const input = {
      ...baseInput,
      ral: 10_000,
      giorniLavorati: 90,
      tipoContratto: 'determinato',
    } as const;
    const alLimite = calc.calcolaStipendioNetto({ ...input, altriRedditi: 5_919 });
    const oltreLimite = calc.calcolaStipendioNetto({ ...input, altriRedditi: 5_919.01 });

    expect(alLimite.irpef.imponibileIrpef).toBe(15_000);
    expect(alLimite.detrazioniLavoro.detrazioneEffettiva).toBe(1_380);
    expect(oltreLimite.detrazioniLavoro.minimo).toBeUndefined();
    expect(oltreLimite.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(764.38, 2);
  });

  it.each([
    { aTempoDeterminato: true, giorniAggiuntivi: 60, detrazione: 1_380 },
    { aTempoDeterminato: false, giorniAggiuntivi: 60, detrazione: 803.42 },
    { aTempoDeterminato: true, giorniAggiuntivi: 0, detrazione: 1_380 },
    { aTempoDeterminato: true, giorniAggiuntivi: 180, detrazione: 1_446.16 },
  ])(
    'cumula i redditi e $giorniAggiuntivi giorni distinti (altro rapporto a termine: $aTempoDeterminato)',
    ({ aTempoDeterminato, giorniAggiuntivi, detrazione }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 4_000,
        giorniLavorati: 90,
        altriRapporti: { redditoImponibile: 3_000, aTempoDeterminato, giorniAggiuntivi },
      });

      expect(result.contributiInps.totaleContributi).toBeCloseTo(367.6, 2);
      expect(result.irpef.imponibileIrpef).toBeCloseTo(6_632.4, 2);
      expect(result.detrazioniLavoro.coefficienteGiorni).toBe((90 + giorniAggiuntivi) / 365);
      expect(result.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(detrazione, 2);
      expect(result.trattamentoIntegrativo.importo).toBeCloseTo(
        (1_200 * (90 + giorniAggiuntivi)) / 365,
      );
    },
  );

  it('applica il minimo una sola volta con due rapporti a termine', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 5_000,
      tipoContratto: 'determinato',
      giorniLavorati: 90,
      altriRapporti: { redditoImponibile: 3_000, aTempoDeterminato: true, giorniAggiuntivi: 90 },
    });
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBe(1_380);
  });

  it('reddito 15k-28k: formula con coefficiente', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 25_000, // reddito ~22.7k → nella fascia 15k-28k
    });
    // Detrazione: 1910 + 1190 * (28000 - reddito) / 13000
    const reddito = result.irpef.imponibileIrpef;
    const attesa = 1_910 + 1_190 * ((28_000 - reddito) / 13_000);
    expect(result.detrazioniLavoro.detrazioneTeorica).toBeCloseTo(attesa, 2);
  });

  it('reddito 28k-50k: formula decrescente', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000, // reddito ~36.3k
    });
    const reddito = result.irpef.imponibileIrpef;
    const attesa = 1_910 * ((50_000 - reddito) / 22_000);
    expect(result.detrazioniLavoro.detrazioneTeorica).toBeCloseTo(attesa, 2);
  });

  it('reddito > 50k: detrazione zero', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000, // reddito ~72.4k
    });
    expect(result.detrazioniLavoro.detrazioneTeorica).toBe(0);
  });

  it('maggiorazione €65 per redditi 25k-35k', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 35_000, // reddito ~31.8k → tra 25k e 35k
    });
    expect(result.detrazioniLavoro.maggiorazione).toBe(65);
  });

  it('nessuna maggiorazione per redditi < 25k', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 25_000, // reddito ~22.7k < 25k
    });
    expect(result.detrazioniLavoro.maggiorazione).toBe(0);
  });

  it('nessuna maggiorazione per redditi > 35k', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 50_000, // reddito ~45.4k > 35k
    });
    expect(result.detrazioniLavoro.maggiorazione).toBe(0);
  });

  it('giorniLavorati < 365: detrazione ridotta proporzionalmente', () => {
    const resultFull = calc.calcolaStipendioNetto(baseInput);
    const resultPartial = calc.calcolaStipendioNetto({
      ...baseInput,
      giorniLavorati: 200,
    });
    expect(resultFull.detrazioniLavoro.maggiorazione).toBe(0);
    expect(resultPartial.detrazioniLavoro.coefficienteGiorni).toBeCloseTo(200 / 365, 4);
    expect(resultPartial.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(
      resultFull.detrazioniLavoro.detrazioneEffettiva * (200 / 365),
      2,
    );
  });

  it('la maggiorazione €65 non è rapportata ai giorni lavorati', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 35_000, // reddito ~31.8k → maggiorazione
      giorniLavorati: 200,
    });
    expect(result.detrazioniLavoro.maggiorazione).toBe(65);
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(
      result.detrazioniLavoro.detrazioneTeorica * (200 / 365) + 65,
      2,
    );
  });
});

// ============================================================================
// DETRAZIONI CARICHI FAMILIARI
// ============================================================================

describe('Detrazioni carichi familiari', () => {
  // Con una RAL di €15.000 l'imponibile da lavoro è €13.621,50: gli altri redditi completano il reddito
  const conReddito = (reddito: number): InputCalcoloStipendio => ({
    ...baseInput,
    ral: 15_000,
    altriRedditi: reddito - 13_621.5,
  });

  describe('Coniuge a carico', () => {
    // Ogni fascia e maggiorazione spetta oltre l'estremo inferiore e fino a quello superiore incluso
    it.each([
      [14_999.99, 690.0000733],
      [15_000, 690],
      [15_000.01, 690],
      [28_999.99, 690],
      [29_000, 690],
      [29_000.01, 700],
      [29_200, 700],
      [29_200.01, 710],
      [34_700, 710],
      [34_700.01, 720],
      [35_000, 720],
      [35_000.01, 710],
      [35_100, 710],
      [35_100.01, 700],
      [35_200, 700],
      [35_200.01, 690],
      [40_000, 690],
      [40_000.01, 689.9998275],
      [79_999.99, 0.0001725],
      [80_000, 0],
    ])('reddito complessivo %d: detrazione %d', (reddito, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(reddito),
        coniuge: { redditoAnnuo: 0 },
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(reddito, 6);
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBeCloseTo(attesa, 6);
    });

    it('coniuge con reddito > €2.840,51: nessuna detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 3_000 },
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(0);
    });

    it('coniuge con reddito ≤ €2.840,51 e reddito complessivo ≤ 15k: formula fascia 1', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        coniuge: { redditoAnnuo: 0 },
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBeGreaterThan(0);
      // Fascia 1: 800 - 110 * (reddito / 15000)
      const reddito = result.irpef.imponibileIrpef;
      const attesa = 800 - 110 * (reddito / 15_000);
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBeCloseTo(attesa, 0);
    });

    it('coniuge con reddito complessivo 15k-40k: importo fisso €690 + eventuali maggiorazioni', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0 },
      });
      // Fascia 2: 690 fisso (reddito ~27.2k → nessuna maggiorazione)
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(690);
    });

    it('coniuge con maggiorazione (reddito 29.2k-34.7k → +€20)', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 35_000, // reddito ~31.8k → nella fascia 29.2k-34.7k
        coniuge: { redditoAnnuo: 0 },
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(710);
    });

    it('coniuge con reddito complessivo 40k-80k: formula decrescente', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 55_000,
        coniuge: { redditoAnnuo: 0 },
      });
      const reddito = result.irpef.imponibileIrpef;
      const attesa = 690 * ((80_000 - reddito) / 40_000);
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBeCloseTo(attesa, 0);
    });

    it('coniuge con reddito complessivo > 80k: zero', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 100_000,
        coniuge: { redditoAnnuo: 0 },
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(0);
    });

    it('coniuge con percentualeCarico 50%: detrazione dimezzata', () => {
      const result100 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0, percentualeCarico: 100 },
      });
      const result50 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0, percentualeCarico: 50 },
      });
      expect(result50.detrazioniFamiliari.detrazioneConiuge).toBeCloseTo(
        result100.detrazioniFamiliari.detrazioneConiuge / 2,
        2,
      );
    });
  });

  describe('Figli a carico', () => {
    it('figlio età 25 (21-29): ha diritto alla detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 25, disabile: false }],
      });
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(1);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeGreaterThan(0);
    });

    it.each([false, true])('figlio di 20 anni (disabile: %s): detrazione zero', (disabile) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 20, disabile }],
      });
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(0);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBe(0);
    });

    it('figlio età 31 (≥30, non disabile): NON ha diritto alla detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 31, disabile: false }],
      });
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(0);
    });

    it('figlio con reddito troppo alto: nessuna detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 25, disabile: false, redditoAnnuo: 5_000 }],
      });
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(0);
    });

    it('figlio ≤ 24 anni: limite reddito più alto (€4.000)', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 22, disabile: false, redditoAnnuo: 3_500 }],
      });
      // 3500 ≤ 4000 (limite giovani) → a carico, età 22 (21 ≤ 22 < 30) → detrazione
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(1);
    });

    it('figlio con percentualeCarico 50%: detrazione dimezzata', () => {
      const result100 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 25, disabile: false }],
      });
      const result50 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 25, disabile: false, percentualeCarico: 50 }],
      });
      expect(result50.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(
        result100.detrazioniFamiliari.detrazioneFigli / 2,
        2,
      );
    });

    it('più figli: coefficienteBase aumenta di €15.000 per figlio', () => {
      const result1 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 25, disabile: false }],
      });
      const result2 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [
          { eta: 25, disabile: false },
          { eta: 27, disabile: false },
        ],
      });
      expect(result2.detrazioniFamiliari.numeroFigliConDetrazione).toBe(2);
      expect(result2.detrazioniFamiliari.detrazioneFigli).toBeGreaterThan(
        result1.detrazioniFamiliari.detrazioneFigli,
      );
    });

    it('il coefficiente aumentato vale per tutti i figli, non solo dal secondo', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [
          { eta: 25, disabile: false },
          { eta: 27, disabile: false },
        ],
      });
      const reddito = result.irpef.imponibileIrpef;
      const attesa = 2 * 950 * ((110_000 - reddito) / 110_000);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(attesa, 2);
    });

    it.each([
      { caso: 'sotto i 21 anni', figlio: { eta: 18, disabile: false } },
      { caso: 'sotto i 21 anni con disabilità', figlio: { eta: 20, disabile: true } },
      { caso: 'dai 30 anni senza disabilità', figlio: { eta: 30, disabile: false } },
      {
        caso: 'con reddito oltre il limite',
        figlio: { eta: 25, disabile: false, redditoAnnuo: 3_000 },
      },
      { caso: 'con zero mesi a carico', figlio: { eta: 25, disabile: false, mesiCarico: 0 } },
    ])('il figlio $caso è escluso dal coefficiente della detrazione', ({ figlio }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta: 25, disabile: false }, figlio],
      });
      const reddito = result.irpef.imponibileIrpef;
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(1);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(
        950 * ((95_000 - reddito) / 95_000),
        2,
      );
    });

    it.each([21, 30])('figlio con disabilità di %i anni: importo teorico di €950', (eta) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [{ eta, disabile: true }],
      });
      const reddito = result.irpef.imponibileIrpef;
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(1);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(
        950 * ((95_000 - reddito) / 95_000),
        2,
      );
    });

    it('più di tre figli con detrazione: €950 teorici per ciascuno', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [
          { eta: 25, disabile: false },
          { eta: 23, disabile: false },
          { eta: 21, disabile: false },
          { eta: 30, disabile: true },
        ],
      });
      const reddito = result.irpef.imponibileIrpef;
      const coefficiente = 95_000 + 15_000 * 3;
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(4);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(
        4 * 950 * ((coefficiente - reddito) / coefficiente),
        2,
      );
    });

    it('il figlio con diritto per un mese conta nel coefficiente anche con quota zero', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        figli: [
          { eta: 25, disabile: false },
          { eta: 21, disabile: false, mesiCarico: 1, percentualeCarico: 0 },
        ],
      });
      const reddito = result.irpef.imponibileIrpef;
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(
        950 * ((110_000 - reddito) / 110_000),
        2,
      );
    });

    it('reddito oltre il coefficiente: detrazione zero, mai negativa', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 120_000,
        figli: [{ eta: 25, disabile: false }],
      });
      expect(result.detrazioniFamiliari.detrazioneFigli).toBe(0);
    });
  });

  describe('Ascendenti a carico', () => {
    it('ascendente convivente con reddito ≤ €2.840,51: ha diritto alla detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        ascendenti: [{ redditoAnnuo: 2_000, convivente: true }],
      });
      expect(result.detrazioniFamiliari.numeroAscendentiConDetrazione).toBe(1);
      expect(result.detrazioniFamiliari.detrazioneAscendenti).toBeGreaterThan(0);
    });

    it('ascendente NON convivente: nessuna detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        ascendenti: [{ redditoAnnuo: 2_000, convivente: false }],
      });
      expect(result.detrazioniFamiliari.numeroAscendentiConDetrazione).toBe(0);
      expect(result.detrazioniFamiliari.detrazioneAscendenti).toBe(0);
    });

    it('ascendente con reddito > €2.840,51: nessuna detrazione', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        ascendenti: [{ redditoAnnuo: 3_000, convivente: true }],
      });
      expect(result.detrazioniFamiliari.numeroAscendentiConDetrazione).toBe(0);
    });

    it.each([
      { caso: 'per intero', quota: undefined, mesiCarico: undefined, attesa: 375 },
      {
        caso: 'in parti uguali tra due aventi diritto',
        quota: 50,
        mesiCarico: undefined,
        attesa: 187.5,
      },
      {
        caso: 'a un terzo tra tre aventi diritto',
        quota: 100 / 3,
        mesiCarico: undefined,
        attesa: 125,
      },
      { caso: 'in parti uguali per sei mesi', quota: 50, mesiCarico: 6, attesa: 93.75 },
      { caso: 'con quota zero', quota: 0, mesiCarico: undefined, attesa: 0 },
    ])('a €40.000 di reddito, detrazione $caso: €$attesa', ({ quota, mesiCarico, attesa }) => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        ascendenti: [{ redditoAnnuo: 0, convivente: true, percentualeCarico: quota, mesiCarico }],
      });
      expect(result.detrazioniFamiliari.numeroAscendentiConDetrazione).toBe(1);
      expect(result.detrazioniFamiliari.detrazioneAscendenti).toBeCloseTo(attesa, 6);
    });

    it('ogni ascendente ha la propria quota', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        ascendenti: [
          { redditoAnnuo: 0, convivente: true, percentualeCarico: 50 },
          { redditoAnnuo: 0, convivente: true },
        ],
      });
      expect(result.detrazioniFamiliari.numeroAscendentiConDetrazione).toBe(2);
      expect(result.detrazioniFamiliari.detrazioneAscendenti).toBeCloseTo(187.5 + 375, 6);
    });
  });

  describe('Primo figlio in mancanza del coniuge (art. 12, c. 1, lett. c, TUIR)', () => {
    it('a €40.000 spetta la detrazione per il coniuge, più conveniente', () => {
      const figli = [{ eta: 25, disabile: false }];
      const ordinaria = calc.calcolaStipendioNetto({ ...conReddito(40_000), figli });
      const genitoreSolo = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        figli,
        genitoreSolo: true,
      });
      expect(ordinaria.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(550, 6);
      expect(genitoreSolo.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(690, 6);
      expect(genitoreSolo.detrazioniFamiliari.detrazioneConiuge).toBe(0);
      expect(genitoreSolo.detrazioniFamiliari.numeroFigliConDetrazione).toBe(1);
    });

    it('a €15.000 resta la detrazione per figli, più conveniente', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(15_000),
        figli: [{ eta: 25, disabile: false }],
        genitoreSolo: true,
      });
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(800, 6);
    });

    it('si applica al figlio più grande, rapportata ai suoi mesi', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        figli: [
          { eta: 23, disabile: false },
          { eta: 27, disabile: false, mesiCarico: 6 },
        ],
        genitoreSolo: true,
      });
      const perFiglio = 950 * (70_000 / 110_000);
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(2);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(perFiglio + 690 / 2, 6);
    });

    it('il primo figlio deve dare diritto alla detrazione per figli', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        figli: [
          { eta: 18, disabile: false },
          { eta: 31, disabile: false },
        ],
        genitoreSolo: true,
      });
      expect(result.detrazioniFamiliari.detrazioneFigli).toBe(0);
    });

    it('non si applica a chi indica il coniuge, anche se non è a carico', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        coniuge: { redditoAnnuo: 10_000 },
        figli: [{ eta: 25, disabile: false }],
        genitoreSolo: true,
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(0);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(550, 6);
    });
  });

  describe('Familiari residenti all’estero', () => {
    const famiglia = {
      coniuge: { redditoAnnuo: 0, residenteEstero: true },
      figli: [
        { eta: 25, disabile: false, residenteEstero: true },
        { eta: 23, disabile: false },
      ],
      ascendenti: [{ redditoAnnuo: 0, convivente: true, residenteEstero: true }],
    } satisfies Partial<InputCalcoloStipendio>;

    it('con cittadinanza italiana, UE o SEE le detrazioni spettano', () => {
      const result = calc.calcolaStipendioNetto({ ...conReddito(40_000), ...famiglia });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(690);
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(2);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(2 * 950 * (70 / 110), 6);
      expect(result.detrazioniFamiliari.detrazioneAscendenti).toBeCloseTo(375, 6);
    });

    it('senza cittadinanza italiana, UE o SEE spettano solo per i familiari residenti in Italia', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        ...famiglia,
        cittadinanzaUeSee: false,
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(0);
      expect(result.detrazioniFamiliari.numeroFigliConDetrazione).toBe(1);
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(550, 6);
      expect(result.detrazioniFamiliari.numeroAscendentiConDetrazione).toBe(0);
      expect(result.detrazioniFamiliari.detrazioneAscendenti).toBe(0);
    });

    it('senza cittadinanza italiana, UE o SEE il coniuge all’estero esclude il primo figlio come coniuge', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        ...famiglia,
        cittadinanzaUeSee: false,
        genitoreSolo: true,
      });
      expect(result.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(550, 6);
    });

    it('senza cittadinanza italiana, UE o SEE spetta la detrazione per il coniuge residente in Italia', () => {
      const result = calc.calcolaStipendioNetto({
        ...conReddito(40_000),
        coniuge: { redditoAnnuo: 0 },
        cittadinanzaUeSee: false,
      });
      expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(690);
    });
  });

  it('senza carichi familiari: tutte le detrazioni familiari sono zero', () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.detrazioniFamiliari.detrazioneConiuge).toBe(0);
    expect(result.detrazioniFamiliari.detrazioneFigli).toBe(0);
    expect(result.detrazioniFamiliari.detrazioneAscendenti).toBe(0);
    expect(result.detrazioniFamiliari.totaleDetrazioniFamiliari).toBe(0);
  });

  describe('Rapporto ai mesi (art. 12, c. 3, TUIR)', () => {
    it('coniuge a carico per 6 mesi: detrazione dimezzata', () => {
      const intero = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0 },
      });
      const parziale = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0, mesiCarico: 6 },
      });
      expect(parziale.detrazioniFamiliari.detrazioneConiuge).toBeCloseTo(
        intero.detrazioniFamiliari.detrazioneConiuge / 2,
        6,
      );
    });

    it('figlio a carico per 3 mesi: detrazione IRPEF a un quarto', () => {
      const intero = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        figli: [{ eta: 25, disabile: false }],
      });
      const parziale = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        figli: [{ eta: 25, disabile: false, mesiCarico: 3 }],
      });
      expect(parziale.detrazioniFamiliari.detrazioneFigli).toBeCloseTo(
        intero.detrazioniFamiliari.detrazioneFigli / 4,
        6,
      );
    });

    it('ascendente a carico per 9 mesi: detrazione a tre quarti', () => {
      const intero = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        ascendenti: [{ redditoAnnuo: 0, convivente: true }],
      });
      const parziale = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        ascendenti: [{ redditoAnnuo: 0, convivente: true, mesiCarico: 9 }],
      });
      expect(parziale.detrazioniFamiliari.detrazioneAscendenti).toBeCloseTo(
        (intero.detrazioniFamiliari.detrazioneAscendenti * 3) / 4,
        6,
      );
    });

    it('mesi fuori intervallo vengono limitati a 0-12', () => {
      const intero = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0 },
      });
      const oltre = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0, mesiCarico: 15 },
      });
      const zero = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        coniuge: { redditoAnnuo: 0, mesiCarico: 0 },
      });
      expect(oltre.detrazioniFamiliari.detrazioneConiuge).toBe(
        intero.detrazioniFamiliari.detrazioneConiuge,
      );
      expect(zero.detrazioniFamiliari.detrazioneConiuge).toBe(0);
    });
  });

  it('totaleDetrazioniFamiliari = coniuge + figli + ascendenti', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
      coniuge: { redditoAnnuo: 0 },
      figli: [{ eta: 25, disabile: false }],
      ascendenti: [{ redditoAnnuo: 1_000, convivente: true }],
    });
    expect(result.detrazioniFamiliari.totaleDetrazioniFamiliari).toBeCloseTo(
      result.detrazioniFamiliari.detrazioneConiuge +
        result.detrazioniFamiliari.detrazioneFigli +
        result.detrazioniFamiliari.detrazioneAscendenti,
      2,
    );
  });
});

// ============================================================================
// CUNEO FISCALE
// ============================================================================

describe('Cuneo fiscale', () => {
  it('reddito complessivo ≤ 8.500: indennità esente 7.1%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 7_000, // reddito ~6.4k
    });
    expect(result.cuneoFiscale.spettaIndennita).toBe(true);
    expect(result.cuneoFiscale.spettaDetrazione).toBe(false);
    expect(result.cuneoFiscale.percentualeIndennita).toBe(0.071);
    expect(result.cuneoFiscale.indennitaEsente).toBeGreaterThan(0);
  });

  it('reddito complessivo 8.500-15.000: indennità esente 5.3%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 12_000, // reddito ~10.9k
    });
    expect(result.cuneoFiscale.spettaIndennita).toBe(true);
    expect(result.cuneoFiscale.percentualeIndennita).toBe(0.053);
  });

  it('reddito complessivo 15.000-20.000: indennità esente 4.8%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 18_000, // reddito ~16.3k
    });
    expect(result.cuneoFiscale.spettaIndennita).toBe(true);
    expect(result.cuneoFiscale.percentualeIndennita).toBe(0.048);
  });

  it('reddito complessivo 20.000-32.000: detrazione €1.000', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000, // reddito ~27.2k
    });
    expect(result.cuneoFiscale.spettaIndennita).toBe(false);
    expect(result.cuneoFiscale.spettaDetrazione).toBe(true);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBe(1_000);
  });

  it('reddito complessivo 32.000-40.000: detrazione in decalage', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 38_000, // reddito ~34.5k
    });
    expect(result.cuneoFiscale.spettaDetrazione).toBe(true);
    const reddito = result.irpef.imponibileIrpef;
    const attesa = 1_000 * ((40_000 - reddito) / 8_000);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBeCloseTo(attesa, 0);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBeLessThan(1_000);
  });

  it('indennità: la fascia percentuale usa il reddito annualizzato', () => {
    // RAL 7.000 su 200 giorni: reddito ~6.4k, annualizzato ~11.6k → 5,3% anziché 7,1%
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 7_000,
      giorniLavorati: 200,
    });
    expect(result.cuneoFiscale.spettaIndennita).toBe(true);
    expect(result.cuneoFiscale.percentualeIndennita).toBe(0.053);
    expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(
      result.irpef.imponibileIrpef * 0.053,
      2,
    );
  });

  it.each([
    { giorniLavorati: 365, altriRedditi: 0, percentuale: 0.053, indennita: 636 },
    { giorniLavorati: 180, altriRedditi: 0, percentuale: 0.048, indennita: 576 },
    { giorniLavorati: 180, altriRedditi: 8_000, percentuale: 0.048, indennita: 576 },
    { giorniLavorati: 180, altriRedditi: 8_000.01, percentuale: undefined, indennita: 0 },
  ])(
    'indennità su €12.000 di lavoro in $giorniLavorati giorni con €$altriRedditi di altri redditi',
    ({ giorniLavorati, altriRedditi, percentuale, indennita }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 12_000 / 0.9081, // €12.000 al netto dei contributi del 9,19%
        giorniLavorati,
        altriRedditi,
      });

      expect(result.cuneoFiscale.spettaIndennita).toBe(percentuale !== undefined);
      expect(result.cuneoFiscale.percentualeIndennita).toBe(percentuale);
      expect(result.cuneoFiscale.indennitaEsente).toBeCloseTo(indennita, 2);
    },
  );

  it('detrazione rapportata al periodo di lavoro', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      giorniLavorati: 200,
    });
    expect(result.cuneoFiscale.spettaDetrazione).toBe(true);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBeCloseTo(1_000 * (200 / 365), 2);
  });

  it('reddito complessivo > 40.000: né indennità né detrazione', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 50_000,
    });
    expect(result.cuneoFiscale.spettaIndennita).toBe(false);
    expect(result.cuneoFiscale.spettaDetrazione).toBe(false);
    expect(result.cuneoFiscale.indennitaEsente).toBe(0);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBe(0);
  });
});

// ============================================================================
// TRATTAMENTO INTEGRATIVO
// ============================================================================

describe('Trattamento integrativo con regime impatriati', () => {
  it.each([false, true])(
    'RAL 40k: nessun trattamento integrativo oltre la soglia comprensiva della quota esente (minorenni: %s)',
    (regimeImpatriatiMinorenni) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        regimeImpatriati: true,
        regimeImpatriatiMinorenni,
      });

      // Reddito prima dell'esenzione: €40.000 - €3.676 = €36.324 > €28.000.
      expect(result.trattamentoIntegrativo.spetta).toBe(false);
      expect(result.trattamentoIntegrativo.importo).toBe(0);
      expect(result.trattamentoIntegrativo.motivoNonSpettanza).toBe(
        'Reddito complessivo (inclusa la quota esente del regime) superiore a €28.000',
      );

      if (regimeImpatriatiMinorenni) {
        // Il recupero della quota esente per la soglia non aumenta l'IRPEF né cambia le detrazioni.
        expect(result.irpef.imponibileIrpef).toBeCloseTo(14_529.6, 2);
        expect(result.irpef.irpefLorda).toBeCloseTo(3_341.808, 2);
        expect(result.detrazioniLavoro.detrazioneEffettiva).toBe(1_955);
        expect(result.nettoAnnuo).toBeCloseTo(35_217.97792, 2);
      }
    },
  );

  it.each([
    {
      altriRedditi: 1_378.5,
      spetta: false,
      importo: 0,
      motivo: 'IRPEF lorda non supera la soglia di capienza',
    },
    { altriRedditi: 1_378.51, spetta: true, importo: 71.4702, motivo: undefined },
  ])(
    'soglia €15.000: altri redditi $altriRedditi, trattamento $importo',
    ({ altriRedditi, spetta, importo, motivo }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        regimeImpatriati: true,
        altriRedditi,
      });

      // Reddito prima dell'esenzione: €13.621,50; imponibile agevolato: €6.810,75.
      // A €15.000 la capienza usa i soli redditi di lavoro: €6.810,75 × 23% = €1.566,47 < €1.880.
      // A €15.000,01 si applica il ramo parziale: €1.955 - €1.883,5298 = €71,4702.
      expect(result.trattamentoIntegrativo.spetta).toBe(spetta);
      expect(result.trattamentoIntegrativo.importo).toBeCloseTo(importo, 2);
      expect(result.trattamentoIntegrativo.importoPieno).toBe(false);
      expect(result.trattamentoIntegrativo.motivoNonSpettanza).toBe(motivo);
    },
  );

  it.each([false, true])(
    'soglia €28.000 inclusiva, oltre soglia nessun bonus anche con detrazioni elevate (minorenni: %s)',
    (regimeImpatriatiMinorenni) => {
      const input: InputCalcoloStipendio = {
        ...baseInput,
        regimeImpatriati: true,
        regimeImpatriatiMinorenni,
        altriRedditi: 5_297.5,
        rateDetrazioniFinoAl2021: 3_000,
      };

      // Reddito prima dell'esenzione: €22.702,50, più €5.297,50 = €28.000.
      const alLimite = calc.calcolaStipendioNetto(input);
      const oltreLimite = calc.calcolaStipendioNetto({ ...input, altriRedditi: 5_297.51 });

      expect(alLimite.trattamentoIntegrativo.spetta).toBe(true);
      expect(alLimite.trattamentoIntegrativo.importo).toBe(1_200);
      expect(alLimite.trattamentoIntegrativo.importoPieno).toBe(false);
      expect(oltreLimite.trattamentoIntegrativo.spetta).toBe(false);
      expect(oltreLimite.trattamentoIntegrativo.importo).toBe(0);
    },
  );
});

describe('Trattamento integrativo', () => {
  it('la riduzione di €75 si applica alla base e rispetta il minimo di €1.380', () => {
    const input = { ...baseInput, ral: 6_550, tipoContratto: 'determinato' } as const;
    for (const giorniLavorati of [90, 265]) {
      const result = calc.calcolaStipendioNetto({ ...input, giorniLavorati });
      expect(result.irpef.irpefLorda).toBeGreaterThan(1_380 - (75 * giorniLavorati) / 365);
      expect(result.irpef.irpefLorda).toBeLessThan(1_380);
      expect(result.trattamentoIntegrativo.spetta).toBe(false);
    }
    const inBusta = calc.calcolaStipendioNetto({
      ...input,
      giorniLavorati: 90,
      ragguagliaMinimoDetrazioneLavoro: true,
    });
    expect(inBusta.trattamentoIntegrativo.importo).toBeCloseTo(1_200 * (90 / 365));
  });

  it('reddito ≤ 15k con IRPEF sufficiente (capienza): spetta €1.200 pieno', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 12_000, // reddito ~10.9k → IRPEF lorda ~2.5k > soglia capienza
    });
    expect(result.trattamentoIntegrativo.spetta).toBe(true);
    expect(result.trattamentoIntegrativo.importo).toBe(1_200);
    expect(result.trattamentoIntegrativo.importoPieno).toBe(true);
  });

  it('reddito ≤ 15k con giorniLavorati < 365: importo rapportato al periodo di lavoro', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 12_000,
      giorniLavorati: 200,
    });
    expect(result.trattamentoIntegrativo.spetta).toBe(true);
    expect(result.trattamentoIntegrativo.importoPieno).toBe(true);
    expect(result.trattamentoIntegrativo.importo).toBeCloseTo(1_200 * (200 / 365), 2);
    expect(result.totaleBonus).toBeCloseTo(
      result.cuneoFiscale.indennitaEsente + 1_200 * (200 / 365),
      2,
    );
  });

  it('reddito ≤ 15k con IRPEF insufficiente (no capienza): non spetta', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 5_000, // reddito ~4.5k → IRPEF lorda ~1.0k < detrazioneLavoro - 75
    });
    expect(result.trattamentoIntegrativo.spetta).toBe(false);
  });

  it('capienza sui soli redditi di lavoro: gli altri redditi non la creano', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 5_000,
      altriRedditi: 5_000,
    });

    // Lavoro: €4.540,50 × 23% = €1.044,32 < €1.880. Con gli altri redditi l'imposta sarebbe €2.194,32.
    expect(result.irpef.irpefLorda).toBeCloseTo(2_194.315, 2);
    expect(result.trattamentoIntegrativo.spetta).toBe(false);
    expect(result.trattamentoIntegrativo.motivoNonSpettanza).toBe(
      'IRPEF lorda non supera la soglia di capienza',
    );
  });

  it('clausola di salvaguardia €75 rapportata al periodo di lavoro', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 3_500,
      giorniLavorati: 146,
    });

    // IRPEF lorda: €3.178,35 × 23% = €731,02. Soglia: (€1.955 - €75) × 146/365 = €752.
    // Con €75 non rapportati la soglia sarebbe €707 e il trattamento spetterebbe.
    expect(result.irpef.irpefLorda).toBeCloseTo(731.0205, 2);
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(782, 2);
    expect(result.trattamentoIntegrativo.spetta).toBe(false);
  });

  it('reddito > 28k: non spetta', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
    });
    expect(result.trattamentoIntegrativo.spetta).toBe(false);
    expect(result.trattamentoIntegrativo.importo).toBe(0);
  });

  it('con €20.000 di imponibile le spese sanitarie ordinarie abbattono l’IRPEF senza dare diritto al trattamento', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 20_000 / 0.9081,
      altreDetrazioni: 3_000,
    });

    expect(result.irpef.imponibileIrpef).toBeCloseTo(20_000);
    expect(result.riepilogoDetrazioni.altre).toBe(3_000);
    expect(result.irpefNetta).toBe(0);
    expect(result.trattamentoIntegrativo).toMatchObject({ spetta: false, importo: 0 });
  });

  it.each([
    [3_000, 0, 1_042.31],
    [2_500, 500, 542.31],
  ])(
    'con €20.000 di imponibile e €%i di rate ammesse riconosce il trattamento sull’eccedenza',
    (rateDetrazioniFinoAl2021, altreDetrazioni, importo) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 20_000 / 0.9081,
        rateDetrazioniFinoAl2021,
        altreDetrazioni,
      });

      expect(result.riepilogoDetrazioni.altre).toBe(3_000);
      expect(result.irpefNetta).toBe(0);
      expect(result.trattamentoIntegrativo).toMatchObject({ spetta: true, importoPieno: false });
      expect(result.trattamentoIntegrativo.importo).toBeCloseTo(importo);
    },
  );
});

// ============================================================================
// ADDIZIONALI
// ============================================================================

describe('Addizionali', () => {
  describe('Umbria 2026', () => {
    // Importi attesi da aliquote e agevolazioni MEF, art. 1 L.R. 2/2025.
    it.each([
      [15_000, 184.5],
      [27_999, 344.3877],
      [28_000, 344.4],
      [28_000.01, 502.100312],
      [28_000.99, 502.130888],
      [28_001, 502.1312],
      [30_000, 564.5],
      [50_000, 1188.5],
      [50_000.01, 1338.500333],
      [60_000, 1671.5],
    ])('aliquote e detrazione regionale: imponibile %d', (imponibile, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        regione: 'UM',
        comune: 'DEFAULT',
        altriRedditi: imponibile - 13_621.5,
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(imponibile, 2);
      expect(result.irpefFinale).toBeGreaterThan(0);
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 6);
      expect(result.addizionali.aliquotaRegionale).toBeCloseTo(attesa / imponibile, 8);
      expect(result.addizionali.addizionaleComunale).toBeCloseTo(imponibile * 0.008, 6);
      expect(result.addizionali.totaleAddizionali).toBeCloseTo(attesa + imponibile * 0.008, 6);
    });

    it('IRPEF zero: nessuna addizionale regionale o comunale', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000 / 0.9081,
        regione: 'UM',
        altreDetrazioni: 20_000,
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(30_000, 2);
      expect(result.irpefFinale).toBe(0);
      expect(result.addizionali.totaleAddizionali).toBe(0);
    });
  });

  describe('Lazio', () => {
    it.each([
      [15_000, 259.5],
      [27_999.99, 484.399827],
      [28_000, 484.4],
      [28_000.01, 632.400333],
      [28_000.99, 632.432967],
      [28_001, 632.4333],
      [29_000, 665.7],
      [30_000, 699],
      [30_000.01, 759.000333],
      [35_000, 925.5],
      [50_000, 1425],
      [60_000, 1758],
    ])('aliquote e detrazione regionale: imponibile %d', (imponibile, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        regione: 'LA',
        comune: 'DEFAULT',
        altriRedditi: imponibile - 13_621.5,
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(imponibile, 2);
      expect(result.irpefFinale).toBeGreaterThan(0);
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 6);
      expect(result.addizionali.aliquotaRegionale).toBeCloseTo(attesa / imponibile, 8);
      expect(result.addizionali.addizionaleComunale).toBeCloseTo(imponibile * 0.008, 6);
      expect(result.addizionali.totaleAddizionali).toBeCloseTo(attesa + imponibile * 0.008, 6);
    });

    it('IRPEF zero: la correzione degli scaglioni non genera addizionali', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        regione: 'LA',
        altreDetrazioni: 20_000,
      });
      expect(result.irpefFinale).toBe(0);
      expect(result.addizionali.totaleAddizionali).toBe(0);
    });

    it("la detrazione regionale non riduce l'IRPEF o l'imponibile comunale", () => {
      const input = {
        ...baseInput,
        ral: 30_000,
        comune: 'DEFAULT',
        altriRedditi: 29_000 - 27_243,
      };
      const lazio = calc.calcolaStipendioNetto({ ...input, regione: 'la' });
      const friuli = calc.calcolaStipendioNetto({ ...input, regione: 'FV' });
      expect(lazio.irpefFinale).toBe(friuli.irpefFinale);
      expect(lazio.addizionali.addizionaleComunale).toBe(friuli.addizionali.addizionaleComunale);
      expect(lazio.addizionali.addizionaleRegionale).toBeCloseTo(665.7, 4);
      expect(friuli.nettoAnnuo - lazio.nettoAnnuo).toBeCloseTo(665.7 - 356.7, 4);
    });
  });

  describe('Friuli Venezia Giulia', () => {
    it.each([
      [14_999.99, 0.007],
      [15_000, 0.007],
      [15_000.01, 0.0123],
      [28_000, 0.0123],
      [50_000, 0.0123],
      [60_000, 0.0123],
    ])("aliquota sull'intero imponibile %d", (imponibile, aliquota) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        regione: 'FV',
        comune: 'DEFAULT',
        altriRedditi: imponibile - 13_621.5,
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(imponibile, 2);
      expect(result.irpefFinale).toBeGreaterThan(0);
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(imponibile * aliquota, 6);
      expect(result.addizionali.aliquotaRegionale).toBeCloseTo(aliquota, 6);
      expect(result.addizionali.addizionaleComunale).toBeCloseTo(imponibile * 0.008, 6);
      expect(result.addizionali.totaleAddizionali).toBeCloseTo(imponibile * (aliquota + 0.008), 6);
    });

    it("IRPEF zero: anche l'addizionale regionale ridotta è zero", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 8_000,
        regione: 'FV',
      });
      expect(result.irpefFinale).toBe(0);
      expect(result.addizionali.addizionaleRegionale).toBe(0);
      expect(result.addizionali.aliquotaRegionale).toBe(0);
    });

    it('RAL 25k: aliquota ordinaria anche sui primi 15k', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        regione: 'fv',
        comune: 'DEFAULT',
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(279.24075, 6);
      expect(result.addizionali.addizionaleComunale).toBeCloseTo(181.62, 4);
      expect(result.nettoAnnuo).toBeCloseTo(20_414.98925, 4);
    });
  });

  describe('Bolzano', () => {
    const inputBolzano: InputCalcoloStipendio = {
      ...baseInput,
      ral: 30_000,
      regione: 'BZ',
      comune: 'A952',
    };

    it.each([
      [27_243, 0],
      [35_000, 0],
      [35_000.01, 0.000123],
      [50_000, 184.5],
      [50_000.01, 184.500123],
      [62_500, 338.25],
      [75_000, 492],
      [90_000, 751.5],
      [90_000.01, 1182.000173],
      [100_000, 1355],
    ])('detrazione base e supplementare: imponibile %d', (imponibile, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        altriRedditi: imponibile - 27_243,
      });
      expect(result.irpefFinale).toBeGreaterThan(0);
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 6);
      expect(result.addizionali.aliquotaRegionale).toBeCloseTo(attesa / imponibile, 8);
    });

    it.each([10, 24, 30, 40])('detrazione regionale per figlio di %d anni', (eta) => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        altriRedditi: 70_000 - 27_243,
        figli: [{ eta, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(90.5, 4);
    });

    it('detrazione figli ripartita per percentuale e mesi', () => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        altriRedditi: 70_000 - 27_243,
        figli: [{ eta: 10, disabile: false, percentualeCarico: 50, mesiCarico: 6 }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(345.5, 4);
    });

    it('le detrazioni cumulabili non generano un credito', () => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        altriRedditi: 40_000 - 27_243,
        figli: [{ eta: 10, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBe(0);
      expect(result.addizionali.aliquotaRegionale).toBe(0);
    });

    it.each([
      [24, 4_000, 90.5],
      [24, 4_000.01, 430.5],
      [25, 2_840.51, 90.5],
      [25, 2_840.52, 430.5],
    ])('limite reddito figlio: età %d, reddito %d', (eta, redditoAnnuo, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        altriRedditi: 70_000 - 27_243,
        figli: [{ eta, redditoAnnuo, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 4);
    });

    it.each([
      [90_000, 71.5],
      [90_000.01, 1182.000173],
    ])('limite 90k per detrazioni base e figli: %d', (imponibile, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        altriRedditi: imponibile - 27_243,
        figli: [
          { eta: 10, disabile: false },
          { eta: 12, disabile: false },
        ],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 6);
    });

    it.each([
      [10_000, 238.5],
      [10_000.01, 1009],
    ])('redditi sostitutivi inclusi nella soglia 90k: %d', (redditiSostitutivi, attesa) => {
      const input = {
        ...inputBolzano,
        altriRedditi: 80_000 - 27_243,
        figli: [{ eta: 10, disabile: false }],
      };
      const senzaRedditiSostitutivi = calc.calcolaStipendioNetto(input);
      const result = calc.calcolaStipendioNetto({
        ...input,
        redditiSostitutivi: { cedolareSecca: redditiSostitutivi },
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 4);
      expect(result.irpef.imponibileIrpef).toBe(80_000);
      expect(result.irpefFinale).toBe(senzaRedditiSostitutivi.irpefFinale);
      expect(result.addizionali.addizionaleComunale).toBe(
        senzaRedditiSostitutivi.addizionali.addizionaleComunale,
      );
    });

    it('redditi sostitutivi non cambiano le detrazioni di Trento', () => {
      const result = calc.calcolaStipendioNetto({
        ...inputBolzano,
        regione: 'TN',
        altriRedditi: 40_000 - 27_243,
        altriRedditiSogliaAddizionale: 100_000,
        figli: [{ eta: 10, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(246, 4);
    });
  });

  describe('Trento', () => {
    const inputTrento: InputCalcoloStipendio = {
      ...baseInput,
      ral: 30_000,
      regione: 'TN',
      comune: 'L378',
    };

    it.each([29_999.99, 30_000])('deduzione fino a 30k: imponibile %d', (imponibile) => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: imponibile - 27_243,
      });
      expect(result.irpefFinale).toBeGreaterThan(0);
      expect(result.addizionali.addizionaleRegionale).toBe(0);
      expect(result.addizionali.aliquotaRegionale).toBe(0);
    });

    it("oltre 30k la deduzione non spetta e si tassa tutto l'imponibile", () => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: 30_000.01 - 27_243,
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(30_000.01, 2);
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(30_000.01 * 0.0123, 4);
    });

    it.each([0, 20, 24, 25, 30, 40])('detrazione regionale per figlio di %d anni', (eta) => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: 40_000 - 27_243,
        figli: [{ eta, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(492 - 246, 4);
    });

    it('detrazione ripartita per percentuale e mesi a carico', () => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: 40_000 - 27_243,
        figli: [{ eta: 10, disabile: false, percentualeCarico: 50, mesiCarico: 6 }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(492 - 61.5, 4);
      expect(result.addizionali.aliquotaRegionale).toBeCloseTo(430.5 / 40_000, 6);
    });

    it("più figli possono azzerare l'addizionale senza generare credito", () => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: 40_000 - 27_243,
        figli: [
          { eta: 10, disabile: false },
          { eta: 12, disabile: false },
          { eta: 15, disabile: false },
        ],
      });
      expect(result.addizionali.addizionaleRegionale).toBe(0);
      expect(result.addizionali.aliquotaRegionale).toBe(0);
    });

    it.each([
      [24, 4_000, 246],
      [24, 4_000.01, 492],
      [25, 2_840.51, 246],
      [25, 2_840.52, 492],
    ])('limite reddito figlio: età %d, reddito %d', (eta, redditoAnnuo, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: 40_000 - 27_243,
        figli: [{ eta, redditoAnnuo, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 4);
    });

    it.each([
      [50_000, 369],
      [50_000.01, 615.000173],
    ])('limite reddito contribuente per detrazione figli: %d', (imponibile, attesa) => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: imponibile - 27_243,
        figli: [{ eta: 10, disabile: false }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 4);
    });

    it('mesi a carico zero: nessuna detrazione regionale', () => {
      const result = calc.calcolaStipendioNetto({
        ...inputTrento,
        altriRedditi: 40_000 - 27_243,
        figli: [{ eta: 10, disabile: false, mesiCarico: 0 }],
      });
      expect(result.addizionali.addizionaleRegionale).toBeCloseTo(492, 4);
    });

    it("la detrazione regionale aumenta il netto senza cambiare l'addizionale comunale", () => {
      const input = { ...inputTrento, altriRedditi: 40_000 - 27_243 };
      const senzaFigli = calc.calcolaStipendioNetto(input);
      const conFiglio = calc.calcolaStipendioNetto({
        ...input,
        figli: [{ eta: 10, disabile: false }],
      });
      expect(conFiglio.nettoAnnuo - senzaFigli.nettoAnnuo).toBeCloseTo(246, 4);
      expect(conFiglio.addizionali.addizionaleComunale).toBe(
        senzaFigli.addizionali.addizionaleComunale,
      );
    });
  });

  it.each([1_378.49, 1_378.5])(
    "Valle d'Aosta: esenzione fino a 15k con altri redditi pari a %d",
    (altriRedditi) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        regione: 'VA',
        comune: 'A326',
        altriRedditi,
      });
      expect(result.irpef.imponibileIrpef).toBeCloseTo(13_621.5 + altriRedditi, 2);
      expect(result.irpefFinale).toBeGreaterThan(0);
      expect(result.addizionali.addizionaleRegionale).toBe(0);
      expect(result.addizionali.aliquotaRegionale).toBe(0);
      expect(result.addizionali.addizionaleComunale).toBeCloseTo(
        (13_621.5 + altriRedditi) * 0.005,
        4,
      );
      expect(result.addizionali.totaleAddizionali).toBe(result.addizionali.addizionaleComunale);
    },
  );

  it("Valle d'Aosta: oltre 15k si tassa l'intero imponibile", () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 15_000,
      regione: 'va',
      comune: 'A326',
      altriRedditi: 1_378.51,
    });
    expect(result.irpef.imponibileIrpef).toBeCloseTo(15_000.01, 2);
    expect(result.irpefFinale).toBeGreaterThan(0);
    expect(result.addizionali.addizionaleRegionale).toBeCloseTo(15_000.01 * 0.0123, 4);
    expect(result.addizionali.aliquotaRegionale).toBeCloseTo(0.0123, 4);
  });

  it("Valle d'Aosta: RAL 15k con IRPEF positiva e addizionale regionale zero", () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 15_000,
      regione: 'VA',
      comune: 'A326',
    });
    expect(result.irpefFinale).toBeGreaterThan(0);
    expect(result.addizionali.addizionaleRegionale).toBe(0);
    expect(result.addizionali.addizionaleComunale).toBeCloseTo(68.1075, 4);
  });

  it('IRPEF azzerata dalle detrazioni lavoro: entrambe le addizionali sono zero', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 8_000,
      regione: 'AB',
      comune: 'A008',
    });
    expect(result.irpefFinale).toBe(0);
    expect(result.addizionali.addizionaleRegionale).toBe(0);
    expect(result.addizionali.addizionaleComunale).toBe(0);
    expect(result.addizionali.aliquotaRegionale).toBe(0);
    expect(result.addizionali.aliquotaComunale).toBe(0);
    expect(result.addizionali.totaleAddizionali).toBe(0);
    expect(result.addizionali.esenzioneComunaleApplicata).toBe(false);
    expect(result.totaleTrattenute).toBeCloseTo(735.2, 2);
  });

  it('IRPEF azzerata dal cuneo: entrambe le addizionali sono zero', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      comune: 'A004',
      altreDetrazioni: 2_500,
    });
    expect(result.irpefNetta).toBeCloseTo(326.65, 2);
    expect(result.irpefFinale).toBe(0);
    expect(result.addizionali.addizionaleRegionale).toBe(0);
    expect(result.addizionali.addizionaleComunale).toBe(0);
    expect(result.addizionali.totaleAddizionali).toBe(0);
    expect(result.nettoAnnuo).toBeCloseTo(22_702.5, 2);
  });

  it('IRPEF appena positiva dopo il cuneo: le addizionali restano dovute', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      comune: 'A004',
      altreDetrazioni: 1_826.64,
    });
    expect(result.irpefFinale).toBeCloseTo(0.01, 2);
    expect(result.addizionali.addizionaleRegionale).toBeCloseTo(306.1995, 4);
    expect(result.addizionali.addizionaleComunale).toBeCloseTo(158.9175, 4);
  });

  it('comune sconosciuto con IRPEF zero: nessuna addizionale di default', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 8_000,
      comune: 'ZZZZ',
    });
    expect(result.irpefFinale).toBe(0);
    expect(result.addizionali.totaleAddizionali).toBe(0);
  });

  it('trattamento integrativo con IRPEF positiva: le addizionali restano dovute', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 15_000,
      regione: 'AB',
      comune: 'A008',
    });
    expect(result.trattamentoIntegrativo.importo).toBeGreaterThan(0);
    expect(result.irpefFinale).toBeGreaterThan(0);
    expect(result.addizionali.addizionaleRegionale).toBeCloseTo(227.47905, 4);
    expect(result.addizionali.addizionaleComunale).toBeCloseTo(68.1075, 4);
  });

  it('addizionale regionale Lombardia: calcolo per scaglioni progressivi', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000, // reddito ~36.3k → attraversa 3 scaglioni LO
    });
    const reddito = result.irpef.imponibileIrpef;
    // Lombardia: ≤15k @ 1.23%, 15k-28k @ 1.58%, 28k-50k @ 1.72%
    const attesa =
      15_000 * 0.0123 +
      (Math.min(reddito, 28_000) - 15_000) * 0.0158 +
      Math.max(0, reddito - 28_000) * 0.0172;
    expect(result.addizionali.addizionaleRegionale).toBeCloseTo(attesa, 0);
    expect(result.addizionali.addizionaleRegionale).toBeGreaterThan(0);
  });

  it('addizionale comunale Milano (F205): aliquota fissa 0.8%', () => {
    // Milano ha esenzione 23k, con reddito sopra soglia → aliquota 0.8%
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
    });
    const reddito = result.irpef.imponibileIrpef;
    expect(result.addizionali.addizionaleComunale).toBeCloseTo(reddito * 0.008, 0);
    expect(result.addizionali.aliquotaComunale).toBe(0.008);
  });

  it('addizionale comunale con esenzione: reddito sotto soglia → zero', () => {
    // Milano: esenzione 23k → con RAL bassa il reddito è sotto 23k
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 20_000, // reddito ~18.2k < 23k
    });
    expect(result.addizionali.addizionaleComunale).toBe(0);
    expect(result.addizionali.esenzioneComunaleApplicata).toBe(true);
  });

  it('esenzione comunale a Bardolino: conta solo i figli fiscalmente a carico', () => {
    const figlio = { eta: 10, disabile: false };
    const input = {
      ...baseInput,
      regione: 'VE',
      comune: 'A650',
      ral: 40_000,
      figli: [figlio, figlio, figlio],
    };
    const quartoACarico = calc.calcolaStipendioNetto({ ...input, figli: [...input.figli, figlio] });
    const quartoConReddito = calc.calcolaStipendioNetto({
      ...input,
      figli: [...input.figli, { ...figlio, redditoAnnuo: 4_001 }],
    });
    const quartoSenzaMesi = calc.calcolaStipendioNetto({
      ...input,
      figli: [...input.figli, { ...figlio, mesiCarico: 0 }],
    });
    const imponibile = quartoACarico.irpef.imponibileIrpef;

    expect(imponibile).toBeGreaterThan(35_000);
    expect(imponibile).toBeLessThan(45_000);
    expect(quartoACarico.irpefFinale).toBeGreaterThan(0);
    expect(quartoACarico.addizionali.addizionaleComunale).toBe(0);
    expect(quartoConReddito.addizionali.addizionaleComunale).toBeCloseTo(imponibile * 0.004, 6);
    expect(quartoSenzaMesi.addizionali.addizionaleComunale).toBeCloseTo(imponibile * 0.004, 6);
  });

  it('esenzione comunale per i soli redditi di lavoro a Castelfranco di Sotto', () => {
    const input = { ...baseInput, regione: 'TO', comune: 'C113', ral: 11_500 / 0.9081 };
    const soloLavoro = calc.calcolaStipendioNetto(input);
    const conAltroRapporto = calc.calcolaStipendioNetto({
      ...input,
      altriRapporti: { redditoImponibile: 100 },
    });
    const conAltriRedditi = calc.calcolaStipendioNetto({ ...input, altriRedditi: 100 });
    const conCedolare = calc.calcolaStipendioNetto({
      ...input,
      redditiSostitutivi: { cedolareSecca: 100 },
    });

    expect(soloLavoro.irpefFinale).toBeGreaterThan(0);
    expect(soloLavoro.addizionali.esenzioneComunaleApplicata).toBe(true);
    expect(conAltroRapporto.addizionali.esenzioneComunaleApplicata).toBe(true);
    expect(conAltriRedditi.addizionali.addizionaleComunale).toBeCloseTo(
      conAltriRedditi.irpef.imponibileIrpef * 0.008,
      6,
    );
    expect(conCedolare.addizionali.addizionaleComunale).toBeCloseTo(
      conCedolare.irpef.imponibileIrpef * 0.008,
      6,
    );
  });

  it('comune sconosciuto: fallback a aliquota default 0.8%', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      comune: 'ZZZZ',
      ral: 40_000,
    });
    const reddito = result.irpef.imponibileIrpef;
    expect(result.addizionali.addizionaleComunale).toBeCloseTo(reddito * 0.008, 0);
  });

  it('comune con scaglioni progressivi: calcolo corretto', () => {
    // A005 = Abbadia Lariana: scaglioni [28k@0.76%, 50k@0.77%, ∞@0.80%], esenzione 15k
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      comune: 'A005',
      ral: 40_000,
    });
    const reddito = result.irpef.imponibileIrpef;
    // reddito ~36.3k > 15k esenzione → non esente
    expect(result.addizionali.esenzioneComunaleApplicata).toBe(false);
    const attesa = 28_000 * 0.0076 + Math.min(reddito - 28_000, 22_000) * 0.0077;
    expect(result.addizionali.addizionaleComunale).toBeCloseTo(attesa, 0);
  });

  it('totaleAddizionali = regionale + comunale', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
    });
    expect(result.addizionali.totaleAddizionali).toBeCloseTo(
      result.addizionali.addizionaleRegionale + result.addizionali.addizionaleComunale,
      2,
    );
  });
});

// ============================================================================
// RIMBORSI TRASFERTA
// ============================================================================

describe('Rimborsi trasferta', () => {
  it('senza rimborsi: tutto a zero', () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.rimborsiTrasferta.totaleRimborsi).toBe(0);
  });

  it('forfettario: €46.48/giorno Italia + €77.47/giorno estero', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [
          { destinazione: 'italia', giorni: 10 },
          { destinazione: 'estero', giorni: 5 },
        ],
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(
      10 * 46.48 + 5 * 77.47,
      2,
    );
    expect(result.rimborsiTrasferta.rimborsiTassati).toBe(0);
  });

  it('misto con solo vitto: riduzione 1/3 del forfettario', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [{ destinazione: 'italia', giorni: 10, vittoAlloggioACarico: 'uno' }],
        rimborsoVitto: 500,
      },
    });
    const atteso = 10 * 30.99;
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(atteso, 2);
    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBeCloseTo(500, 2);
  });

  it('misto con vitto + alloggio: riduzione 2/3 del forfettario', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [{ destinazione: 'italia', giorni: 10, vittoAlloggioACarico: 'entrambi' }],
        rimborsoVitto: 500,
        rimborsoAlloggio: 300,
      },
    });
    const atteso = 10 * 15.49;
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(atteso, 2);
    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBeCloseTo(800, 2);
  });

  it('misto con alloggio fornito gratuitamente: riduzione 1/3 senza rimborsi', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [{ destinazione: 'estero', giorni: 10, vittoAlloggioACarico: 'uno' }],
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(10 * 51.65, 2);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBe(0);
  });

  it('misto con più trasferte: la riduzione vale solo per i giorni indicati', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [
          { destinazione: 'italia', giorni: 30, vittoAlloggioACarico: 'uno' },
          { destinazione: 'italia', giorni: 20 },
        ],
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(
      30 * 30.99 + 20 * 46.48,
      2,
    );
  });

  it('forfettario: non applica riduzioni rimaste impostate sulla trasferta', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10, vittoAlloggioACarico: 'entrambi' }],
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(10 * 46.48, 2);
  });

  it('analitico: ignora le indennità', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'analitico',
        trasferte: [{ destinazione: 'italia', giorni: 10, indennitaGiornaliera: 60 }],
      },
    });
    expect(result.rimborsiTrasferta.totaleRimborsi).toBe(0);
  });

  it('indennità oltre il limite: la parte eccedente è imponibile IRPEF e INPS', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [
          {
            destinazione: 'italia',
            giorni: 10,
            indennitaGiornaliera: 60,
            vittoAlloggioACarico: 'uno',
          },
        ],
      },
    });
    const esente = 10 * 30.99;
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(esente, 2);
    expect(result.rimborsiTrasferta.indennitaEccedente).toBeCloseTo(600 - esente, 2);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(600 - esente, 2);
    expect(result.rimborsiTrasferta.totaleRimborsi).toBeCloseTo(600, 2);
    expect(result.contributiInps.imponibilePrevidenziale).toBeCloseTo(
      baseInput.ral + 600 - esente,
      2,
    );
  });

  it('indennità sotto il limite: è esente solo quanto erogato', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10, indennitaGiornaliera: 30 }],
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(300, 2);
    expect(result.rimborsiTrasferta.indennitaEccedente).toBe(0);
  });

  it('indennità pari a zero: non è esente nulla, a differenza di quella assente', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10, indennitaGiornaliera: 0 }],
      },
    });
    expect(result.rimborsiTrasferta.totaleRimborsi).toBe(0);
  });

  it('limite giornaliero: pieno, ridotto di 1/3 e di 2/3, al centesimo', () => {
    const limite = (
      destinazione: 'italia' | 'estero',
      vittoAlloggioACarico: 'nessuno' | 'uno' | 'entrambi',
    ) =>
      limiteIndennitaTrasferta(
        { destinazione, vittoAlloggioACarico },
        'misto',
        PARAMETRI_2026.trasferta,
      );

    expect(limite('italia', 'nessuno')).toBe(46.48);
    expect(limite('italia', 'uno')).toBe(30.99);
    expect(limite('italia', 'entrambi')).toBe(15.49);
    expect(limite('estero', 'nessuno')).toBe(77.47);
    expect(limite('estero', 'uno')).toBe(51.65);
    expect(limite('estero', 'entrambi')).toBe(25.82);
  });

  it('limite giornaliero: solo il sistema misto lo riduce', () => {
    const trasferta = { destinazione: 'italia', vittoAlloggioACarico: 'entrambi' } as const;

    expect(limiteIndennitaTrasferta(trasferta, 'forfettario', PARAMETRI_2026.trasferta)).toBe(
      46.48,
    );
    expect(limiteIndennitaTrasferta(trasferta, 'misto', PARAMETRI_2026.trasferta)).toBe(15.49);
  });

  it('indennità pari al limite ridotto mostrato: nessuna parte tassata', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [
          {
            destinazione: 'italia',
            giorni: 100,
            indennitaGiornaliera: 30.99,
            vittoAlloggioACarico: 'uno',
          },
        ],
      },
    });
    expect(result.rimborsiTrasferta.indennitaEccedente).toBe(0);
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(3_099, 2);
  });

  it("rimborsi spese tassati separati dall'indennità eccedente", () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [
          {
            destinazione: 'italia',
            giorni: 10,
            indennitaGiornaliera: 40,
            vittoAlloggioACarico: 'uno',
          },
        ],
        rimborsoVitto: 500,
        rimborsoKmImponibile: 100,
        pagamentiTracciabili: false,
      },
    });
    expect(result.rimborsiTrasferta.indennitaEccedente).toBeCloseTo(10 * (40 - 30.99), 2);
    expect(result.rimborsiTrasferta.rimborsiSpeseTassati).toBeCloseTo(600, 2);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(600 + 10 * (40 - 30.99), 2);
  });

  it('forfettario: vitto e alloggio rimborsati sono tassati anche se tracciabili', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10 }],
        rimborsoVitto: 500,
        rimborsoViaggio: 200,
        pagamentiTracciabili: true,
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(10 * 46.48, 2);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(500, 2);
    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBeCloseTo(200, 2);
  });

  it('misto non tracciabile: riduzione applicata e vitto tassato', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'misto',
        trasferte: [{ destinazione: 'italia', giorni: 10, vittoAlloggioACarico: 'uno' }],
        rimborsoVitto: 500,
        pagamentiTracciabili: false,
      },
    });
    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBeCloseTo(10 * 30.99, 2);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(500, 2);
  });

  it('pagamenti non tracciabili: vitto e alloggio diventano tassati', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10 }],
        rimborsoVitto: 500,
        rimborsoAlloggio: 300,
        rimborsoViaggio: 200,
        pagamentiTracciabili: false,
      },
    });
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(800, 2);
    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBeCloseTo(200, 2);
  });

  it('rimborso km fuori comune esente, rimborso km imponibile tassato anche se tracciabile', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'analitico',
        rimborsoKm: 1_000,
        rimborsoKmImponibile: 400,
        pagamentiTracciabili: true,
      },
    });
    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBeCloseTo(1_000, 2);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(400, 2);
    expect(result.contributiInps.imponibilePrevidenziale).toBeCloseTo(baseInput.ral + 400, 2);
  });

  it('rimborso km imponibile si somma a vitto e alloggio non tracciabili', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'analitico',
        rimborsoVitto: 500,
        rimborsoKm: 1_000,
        rimborsoKmImponibile: 400,
        pagamentiTracciabili: false,
      },
    });
    expect(result.rimborsiTrasferta.rimborsiTassati).toBeCloseTo(900, 2);
    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBeCloseTo(1_000, 2);
  });

  it('totaleRimborsi = totaleEsente + rimborsiTassati', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10 }],
        rimborsoVitto: 500,
        rimborsoViaggio: 200,
        pagamentiTracciabili: false,
      },
    });
    expect(result.rimborsiTrasferta.totaleRimborsi).toBeCloseTo(
      result.rimborsiTrasferta.totaleEsente + result.rimborsiTrasferta.rimborsiTassati,
      2,
    );
  });

  it('i rimborsi esenti aumentano il percepito mensile ma non il netto', () => {
    const base = calc.calcolaStipendioNetto(baseInput);
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: { rimborsoAlloggio: 1_200, rimborsoViaggio: 600 },
    });

    expect(result.rimborsiTrasferta.totaleEsente).toBe(1_800);
    expect(result.nettoAnnuo).toBeCloseTo(base.nettoAnnuo, 6);
    expect(result.nettoMensile).toBeCloseTo(base.nettoMensile, 6);
    expect(result.nettoMensilePercepito).toBeCloseTo(base.nettoMensilePercepito + 1_800 / 12, 6);
    expect(result.totalePercepito).toBeCloseTo(base.totalePercepito + 1_800, 6);
  });

  it('il forfettario esente entra nel percepito mensile', () => {
    const base = calc.calcolaStipendioNetto(baseInput);
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10 }],
      },
    });

    expect(result.nettoMensilePercepito).toBeCloseTo(
      base.nettoMensilePercepito + (10 * 46.48) / 12,
      6,
    );
  });

  it('vitto e alloggio aumentano il percepito mensile anche senza pagamenti tracciabili', () => {
    const base = calc.calcolaStipendioNetto(baseInput);
    const rimborsi = { rimborsoVitto: 500, rimborsoAlloggio: 700 };
    const tracciabili = calc.calcolaStipendioNetto({ ...baseInput, rimborsiTrasferta: rimborsi });
    const nonTracciabili = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: { ...rimborsi, pagamentiTracciabili: false },
    });

    expect(tracciabili.nettoMensilePercepito).toBeCloseTo(
      base.nettoMensilePercepito + 1_200 / 12,
      6,
    );

    // I rimborsi tassati passano dal netto e non si sommano una seconda volta
    expect(nonTracciabili.nettoAnnuo).toBeGreaterThan(base.nettoAnnuo);
    expect(nonTracciabili.nettoMensilePercepito).toBeCloseTo(nonTracciabili.nettoMensile, 6);
    expect(nonTracciabili.nettoMensilePercepito).toBeGreaterThan(base.nettoMensilePercepito);
  });

  it('i rimborsi esenti si sommano al welfare esente', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: { rimborsoViaggio: 600 },
      benefitNonTassati: { abbonamentoTrasporto: 300 },
    });

    expect(result.nettoMensilePercepito).toBeCloseTo(result.nettoMensile + 900 / 12, 6);
  });
});

describe('Trasfertisti (art. 51, c. 6, TUIR)', () => {
  const base = calc.calcolaStipendioNetto(baseInput);
  const trasfertista = (dati: Trasfertista, rimborsi: Partial<RimborsiTrasferta> = {}) =>
    calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: { modalitaRimborso: 'trasfertista', trasfertista: dati, ...rimborsi },
    });

  it("il 50% dell'indennità concorre a imponibile e contributi, il resto è esente", () => {
    const result = trasfertista({ indennitaAnnua: 6_000 });

    expect(result.rimborsiTrasferta.trasfertista?.indennitaTassata).toBe(3_000);
    expect(result.rimborsiTrasferta.trasfertista?.indennitaEsente).toBe(3_000);
    expect(result.rimborsiTrasferta.totaleTassato).toBe(3_000);
    expect(result.rimborsiTrasferta.totaleEsente).toBe(3_000);
    expect(result.rimborsiTrasferta.totaleRimborsi).toBe(6_000);
    expect(result.contributiInps.imponibilePrevidenziale).toBeCloseTo(baseInput.ral + 3_000, 2);
  });

  it('coincide con un aumento imponibile della metà, più la metà esente', () => {
    const result = trasfertista({ indennitaAnnua: 6_000 });
    const conAltrettantoImponibile = calc.calcolaStipendioNetto({
      ...baseInput,
      rimborsiTrasferta: { rimborsoKmImponibile: 3_000 },
    });

    expect(result.nettoAnnuo).toBeCloseTo(conAltrettantoImponibile.nettoAnnuo, 6);
    expect(result.totalePercepito).toBeCloseTo(result.nettoAnnuo + 3_000, 6);
    expect(result.nettoMensilePercepito).toBeCloseTo(result.nettoMensile + 3_000 / 12, 6);
  });

  it('non applica i limiti giornalieri né le righe di trasferta', () => {
    const result = trasfertista(
      { indennitaAnnua: 6_000 },
      { trasferte: [{ destinazione: 'italia', giorni: 100, indennitaGiornaliera: 60 }] },
    );

    expect(result.rimborsiTrasferta.rimborsoForfettarioEsente).toBe(0);
    expect(result.rimborsiTrasferta.indennitaEccedente).toBe(0);
    expect(result.rimborsiTrasferta.totaleRimborsi).toBe(6_000);
  });

  it('rimborsi spese e chilometrici sono tassati per intero, anche se tracciabili', () => {
    const result = trasfertista(
      {},
      {
        rimborsoVitto: 100,
        rimborsoAlloggio: 200,
        rimborsoViaggio: 300,
        rimborsoKm: 400,
        rimborsoKmImponibile: 500,
        pagamentiTracciabili: true,
      },
    );

    expect(result.rimborsiTrasferta.rimborsoDocumentatoEsente).toBe(0);
    expect(result.rimborsiTrasferta.rimborsiSpeseTassati).toBe(1_500);
    expect(result.rimborsiTrasferta.totaleEsente).toBe(0);
    expect(result.contributiInps.imponibilePrevidenziale).toBeCloseTo(baseInput.ral + 1_500, 2);
  });

  it('la tracciabilità non cambia il risultato', () => {
    const dati = { indennitaAnnua: 6_000 };
    const rimborsi = { rimborsoVitto: 500, rimborsoViaggio: 200 };

    expect(trasfertista(dati, { ...rimborsi, pagamentiTracciabili: false }).nettoAnnuo).toBeCloseTo(
      trasfertista(dati, { ...rimborsi, pagamentiTracciabili: true }).nettoAnnuo,
      6,
    );
  });

  it("le spese pagate dall'azienda sono imponibili ma non entrano nel netto", () => {
    const result = trasfertista({ speseAzienda: 1_000 });
    const voce = result.ripartizione.entrate.find(
      (v) => v.descrizione === "Spese Trasferta pagate dall'azienda",
    );

    expect(voce?.destinazione).toBe('inNatura');
    expect(voce?.pagatore).toBe('datore');
    expect(result.contributiInps.imponibilePrevidenziale).toBeCloseTo(baseInput.ral + 1_000, 2);
    expect(result.rimborsiTrasferta.trasfertista?.speseAzienda).toBe(1_000);
    expect(result.rimborsiTrasferta.rimborsiTassati).toBe(0);
    expect(result.rimborsiTrasferta.totaleTassato).toBe(1_000);
    expect(result.nettoAnnuo).toBeLessThan(base.nettoAnnuo);
    expect(result.totalePercepito).toBeCloseTo(result.nettoAnnuo, 6);
    expect(result.costoAziendale).toBeGreaterThan(base.costoAziendale + 1_000);
  });

  it("l'intera indennità è utile al TFR, la RAL resta la base senza indennità", () => {
    const result = trasfertista({ indennitaAnnua: 6_000 });

    expect(base.contributiDatore.tfrLordo).toBeCloseTo(baseInput.ral / 13.5, 6);
    expect(result.contributiDatore.tfrLordo).toBeCloseTo((baseInput.ral + 6_000) / 13.5, 6);
    expect(trasfertista({ speseAzienda: 6_000 }).contributiDatore.tfrLordo).toBeCloseTo(
      baseInput.ral / 13.5,
      6,
    );
  });

  it("il costo aziendale comprende l'intera indennità e i contributi sulla metà", () => {
    const result = trasfertista({ indennitaAnnua: 6_000 });
    const entrate = (r: OutputCalcoloStipendio) => entrateDi(r, 'rimborsiTrasferta');

    expect(entrate(result)).toBe(6_000);
    expect(result.contributiDatore.contributiInpsLordi).toBeCloseTo(
      (base.contributiDatore.contributiInpsLordi / baseInput.ral) * (baseInput.ral + 3_000),
      2,
    );
  });

  it('con le altre modalità i campi del trasfertista non contano', () => {
    for (const modalitaRimborso of ['forfettario', 'misto', 'analitico'] as const) {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        rimborsiTrasferta: {
          modalitaRimborso,
          trasfertista: { indennitaAnnua: 6_000, speseAzienda: 1_000 },
        },
      });

      expect(result.rimborsiTrasferta.trasfertista).toBeNull();
      expect(result.rimborsiTrasferta.totaleRimborsi).toBe(0);
      expect(result.contributiDatore.tfrLordo).toBeCloseTo(base.contributiDatore.tfrLordo, 6);
      expect(result.nettoAnnuo).toBeCloseTo(base.nettoAnnuo, 6);
    }
  });

  it('i totali restano somme delle voci', () => {
    const result = trasfertista(
      { indennitaAnnua: 6_000, speseAzienda: 1_000 },
      { rimborsoViaggio: 300 },
    );
    const verso = (destinazione: string) =>
      somma(result.ripartizione.entrate.filter((v) => v.destinazione === destinazione));

    expect(verso('netto') - somma(result.ripartizione.trattenute)).toBeCloseTo(
      result.nettoAnnuo,
      6,
    );
    expect(result.nettoAnnuo + verso('esente')).toBeCloseTo(result.totalePercepito, 6);
    expect(entrateDi(result, 'rimborsiTrasferta')).toBeCloseTo(
      result.rimborsiTrasferta.totaleRimborsi,
      6,
    );
  });
});

// ============================================================================
// BENEFIT NON TASSATI (Welfare aziendale)
// ============================================================================

describe('Benefit non tassati', () => {
  it('senza benefit: tutto a zero', () => {
    const result = calc.calcolaStipendioNetto(baseInput);
    expect(result.benefitNonTassati.totaleEsente).toBe(0);
    expect(result.benefitNonTassati.totaleTassato).toBe(0);
  });

  it('previdenza complementare: valore raw passato (cap condiviso con fondo pensione)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: { previdenzaComplementare: 7_000 },
    });
    // Il valore raw viene restituito in benefitNonTassati (cap applicato nel fondo pensione)
    expect(result.benefitNonTassati.previdenzaComplementare).toBe(7_000);
    // La previdenza NON va in totaleTassato (non è un benefit welfare)
    expect(result.benefitNonTassati.totaleTassato).toBe(0);
    // Il cap €5.300 è applicato nella sezione fondo pensione integrativo
    expect(result.fondoPensioneIntegrativo).not.toBeNull();
    expect(result.fondoPensioneIntegrativo!.contributoWelfareAnnuo).toBe(7_000);
    expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBe(5_300);
    expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBeCloseTo(1_700, 2);
  });

  it('previdenza complementare sotto cap: tutto deducibile', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: { previdenzaComplementare: 3_000 },
    });
    expect(result.benefitNonTassati.previdenzaComplementare).toBe(3_000);
    expect(result.benefitNonTassati.totaleTassato).toBe(0);
    expect(result.fondoPensioneIntegrativo!.deduzioneEffettiva).toBe(3_000);
    expect(result.fondoPensioneIntegrativo!.eccedenzaNonDeducibile).toBe(0);
  });

  it('assistenza sanitaria sopra cap €3.615,20: eccedente imponibile IRPEF, non INPS', () => {
    const senza = calc.calcolaStipendioNetto(baseInput);
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: { assistenzaSanitaria: 5_000 },
    });
    expect(result.benefitNonTassati.assistenzaSanitaria).toBeCloseTo(3_615.2, 2);
    expect(result.benefitNonTassati.assistenzaSanitariaTassata).toBeCloseTo(1_384.8, 2);
    // L'eccedenza non entra in busta né nell'imponibile previdenziale (art. 12, c. 4, lett. f,
    // L. 153/1969), ma concorre al reddito imponibile IRPEF
    expect(result.benefitNonTassati.totaleTassato).toBe(0);
    expect(result.contributiInps.imponibilePrevidenziale).toBe(baseInput.ral);
    expect(result.irpef.imponibileIrpef - senza.irpef.imponibileIrpef).toBeCloseTo(1_384.8, 2);
    expect(result.assistenzaSanitaria).toEqual({
      contributi: 5_000,
      esente: expect.closeTo(3_615.2, 6),
      eccedenza: expect.closeTo(1_384.8, 6),
      limite: 3_615.2,
    });
  });

  it('assistenza sanitaria welfare e Fondo EST condividono il limite', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fondoEst: true,
      benefitNonTassati: { assistenzaSanitaria: 3_600 },
    });
    // Prima il contributo azienda del fondo (156), poi il welfare, poi la quota del dipendente
    expect(result.benefitNonTassati.assistenzaSanitaria).toBeCloseTo(3_615.2 - 156, 2);
    expect(result.benefitNonTassati.assistenzaSanitariaTassata).toBeCloseTo(3_600 - 3_459.2, 2);
    expect(fondo(result, 'fondoEst')!.deduzione).toBe(0);
    expect(result.assistenzaSanitaria!.eccedenza).toBeCloseTo(156 + 24 + 3_600 - 3_615.2, 2);
  });

  it('buoni pasto elettronici: soglia €10/giorno × 220 giorni = €2.200', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: { buoniPasto: 3_000, buoniPastoElettronici: true },
    });
    expect(result.benefitNonTassati.buoniPastoEsenti).toBe(2_200);
    expect(result.benefitNonTassati.buoniPastoTassati).toBe(800);
  });

  it('buoni pasto cartacei: soglia €4/giorno × 220 giorni = €880', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: { buoniPasto: 1_000, buoniPastoElettronici: false },
    });
    expect(result.benefitNonTassati.buoniPastoEsenti).toBe(880);
    expect(result.benefitNonTassati.buoniPastoTassati).toBe(120);
  });

  it.each([
    { totale: 1_500, giorni: 100, elettronici: true, esente: 1_000, tassato: 500 },
    { totale: 2_400, giorni: 240, elettronici: true, esente: 2_400, tassato: 0 },
    { totale: 600, giorni: 100, elettronici: false, esente: 400, tassato: 200 },
    { totale: 960, giorni: 240, elettronici: false, esente: 960, tassato: 0 },
    { totale: 1_500, giorni: 0, elettronici: true, esente: 0, tassato: 1_500 },
  ])('buoni pasto: €$totale per $giorni giorni (elettronici: $elettronici)', (caso) => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: {
        buoniPasto: caso.totale,
        giorniBuoniPasto: caso.giorni,
        buoniPastoElettronici: caso.elettronici,
      },
    });

    expect(result.benefitNonTassati.buoniPastoEsenti).toBe(caso.esente);
    expect(result.benefitNonTassati.buoniPastoTassati).toBe(caso.tassato);
    expect(result.contributiInps.imponibilePrevidenziale).toBe(baseInput.ral + caso.tassato);
  });

  it('i buoni pasto oltre il limite riducono il netto delle sole trattenute', () => {
    const con = (buoniPasto: number) =>
      calc.calcolaStipendioNetto({
        ...baseInput,
        benefitNonTassati: { buoniPasto, buoniPastoElettronici: true, giorniBuoniPasto: 220 },
      });
    const senza = calc.calcolaStipendioNetto(baseInput);
    const entroLimite = con(2_200);
    const oltreLimite = con(4_000);

    expect(entroLimite.nettoAnnuo).toBeCloseTo(senza.nettoAnnuo, 6);
    expect(oltreLimite.benefitNonTassati.buoniPastoTassati).toBe(1_800);
    expect(oltreLimite.irpef.imponibileIrpef).toBeGreaterThan(senza.irpef.imponibileIrpef);
    expect(oltreLimite.bustePaga.ordinaria.altreEntrate).toBe(0);

    // A parità di bonus il netto scende di quanto aumentano le trattenute
    expect(senza.nettoAnnuo - oltreLimite.nettoAnnuo).toBeCloseTo(
      oltreLimite.totaleTrattenute -
        oltreLimite.totaleBonus -
        (senza.totaleTrattenute - senza.totaleBonus),
      6,
    );
    expect(oltreLimite.nettoAnnuo).toBeLessThan(senza.nettoAnnuo);

    // Il percepito, annuo e mensile, comprende l'intero valore dei buoni
    expect(oltreLimite.totalePercepito).toBeCloseTo(oltreLimite.nettoAnnuo + 4_000, 6);
    expect(oltreLimite.nettoMensilePercepito).toBeCloseTo(oltreLimite.nettoMensile + 4_000 / 12, 6);
  });

  it('welfare (abbonamento + servizi): tutto esente', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: {
        abbonamentoTrasporto: 500,
        serviziWelfare: 1_000,
        altri: 200,
      },
    });
    expect(result.benefitNonTassati.altriWelfare).toBe(1_700);
    expect(result.benefitNonTassati.totaleEsente).toBe(1_700);
    expect(result.benefitNonTassati.totaleTassato).toBe(0);
  });

  it('totaleEsente + totaleTassato = tutti i benefit (esclusa previdenza)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      benefitNonTassati: {
        previdenzaComplementare: 7_000,
        assistenzaSanitaria: 5_000,
        buoniPasto: 3_000,
        buoniPastoElettronici: true,
        abbonamentoTrasporto: 500,
      },
    });
    // La previdenza complementare NON è inclusa nei totali benefit (gestita nel fondo pensione)
    expect(result.benefitNonTassati.totaleEsente).toBeCloseTo(
      result.benefitNonTassati.assistenzaSanitaria +
        result.benefitNonTassati.buoniPastoEsenti +
        result.benefitNonTassati.altriWelfare,
      2,
    );
  });
});

// ============================================================================
// FRINGE BENEFIT MONETARI (non auto)
// ============================================================================

describe('Fringe benefit monetari', () => {
  it('buoni acquisto sotto soglia (€1000): esente, imponibile = 0', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: { buoniAcquisto: 500 },
    });
    expect(result.fringeBenefit.sogliaSuperata).toBe(false);
    expect(result.fringeBenefit.valoreImponibile).toBe(0);
    expect(result.fringeBenefit.valoreEsente).toBe(500);
  });

  it('buoni acquisto sopra soglia: TUTTO tassabile', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: { buoniAcquisto: 1_500 },
    });
    expect(result.fringeBenefit.sogliaSuperata).toBe(true);
    expect(result.fringeBenefit.valoreImponibile).toBe(1_500);
    expect(result.fringeBenefit.valoreEsente).toBe(0);
  });

  it('mix buoni + rimborso utenze: totale lordo cumulato per soglia', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: {
        buoniAcquisto: 600,
        rimborsoUtenze: 500,
      },
    });
    // 600 + 500 = 1100 > 1000 → tutto tassabile
    expect(result.fringeBenefit.valoreTotaleLordo).toBe(1_100);
    expect(result.fringeBenefit.sogliaSuperata).toBe(true);
    expect(result.fringeBenefit.valoreImponibile).toBe(1_100);
  });

  it('auto + buoni combinati: valore totale cumulato per soglia', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: {
        buoniAcquisto: 200,
        autoAziendale: {
          costoKmAci: 0.1,
          tipoAlimentazione: 'elettrico',
          mesiUtilizzo: 12,
        },
      },
    });
    // Auto: 0.1 × 15000 × 0.10 = 150. Buoni: 200. Totale: 350 < 1000
    expect(result.fringeBenefit.valoreTotaleLordo).toBeCloseTo(350, 0);
    expect(result.fringeBenefit.sogliaSuperata).toBe(false);
  });

  it('sopra soglia divide l’imponibile tra denaro, buoni e auto', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: {
        buoniAcquisto: 500,
        rimborsoUtenze: 300,
        autoAziendale: {
          costoKmAci: 0.5,
          tipoAlimentazione: 'altro',
          mesiUtilizzo: 12,
        },
      },
    });
    // Auto: 0.5 × 15000 × 0.5 = 3750. Buoni: 500. Utenze: 300. Totale: 4550 > 1000
    expect(result.fringeBenefit.sogliaSuperata).toBe(true);
    expect(result.fringeBenefit.valoreMonetarioImponibile).toBe(300);
    expect(result.fringeBenefit.valoreInNaturaImponibile).toBe(500);
    expect(result.fringeBenefit.valoreAutoImponibile).toBeCloseTo(3_750, 0);
    expect(result.fringeBenefit.valoreImponibile).toBeCloseTo(4_550, 0);
  });

  describe('Buoni e rimborsi monetari a parità di importo (#89)', () => {
    const con = (fringeBenefit: InputCalcoloStipendio['fringeBenefit']) =>
      calc.calcolaStipendioNetto({ ...baseInput, fringeBenefit });
    const senza = calc.calcolaStipendioNetto(baseInput);

    it.each(['buoniAcquisto', 'buoniCarburante', 'altri'] as const)(
      'oltre soglia %s paga le stesse imposte di un rimborso ma non entra nel netto',
      (campo) => {
        const buoni = con({ [campo]: 1_200 });
        const rimborso = con({ rimborsoUtenze: 1_200 });

        expect(buoni.totaleTrattenute).toBeCloseTo(rimborso.totaleTrattenute, 6);
        expect(buoni.irpef.imponibileIrpef).toBeCloseTo(rimborso.irpef.imponibileIrpef, 6);
        expect(buoni.costoAziendale).toBeCloseTo(rimborso.costoAziendale, 6);
        expect(rimborso.nettoAnnuo - buoni.nettoAnnuo).toBeCloseTo(1_200, 6);
        expect(buoni.totalePercepito).toBeCloseTo(rimborso.totalePercepito, 6);
        expect(buoni.nettoAnnuo).toBeLessThan(senza.nettoAnnuo);
        expect(buoni.ripartizione.entrate).toContainEqual({
          descrizione: 'Buoni e beni tassati',
          importo: 1_200,
          categoria: 'fringeBenefit',
          pagatore: 'datore',
          destinazione: 'buoniServizi',
        });
      },
    );

    it('entro soglia i buoni sono esenti e il netto non cambia', () => {
      const buoni = con({ buoniAcquisto: 1_000 });
      expect(buoni.nettoAnnuo).toBeCloseTo(senza.nettoAnnuo, 6);
      expect(buoni.totalePercepito).toBeCloseTo(senza.totalePercepito + 1_000, 6);
      expect(buoni.fringeBenefit.valoreInNaturaImponibile).toBe(0);
    });

    it('la busta ordinaria porta le trattenute ma non il valore dei buoni', () => {
      const { ordinaria } = con({ buoniAcquisto: 1_200 }).bustePaga;
      expect(ordinaria.altreEntrate).toBe(0);
      expect(ordinaria.netto).toBeLessThan(senza.bustePaga.ordinaria.netto);
    });
  });
});

// ============================================================================
// 14 MENSILITA, ALTRI REDDITI, ALTRE DETRAZIONI
// ============================================================================

describe('Premio di risultato (art. 1, c. 182-190, L. 208/2015; L. 199/2025, art. 1, c. 9)', () => {
  const senza = calc.calcolaStipendioNetto(baseInput);
  const ALIQUOTA_INPS = 0.0919;

  function trattenuta(result: OutputCalcoloStipendio, descrizione: string) {
    return result.ripartizione.trattenute.find((voce) => voce.descrizione === descrizione);
  }

  function entrata(result: OutputCalcoloStipendio, descrizione: string) {
    return result.ripartizione.entrate.find((voce) => voce.descrizione === descrizione);
  }

  it('senza premio: dettaglio nullo e nessuna voce', () => {
    expect(senza.premioRisultato).toBeNull();
    expect(entrateDi(senza, 'premioRisultato')).toBe(0);
    expect(trattenuta(senza, 'Imposta sostitutiva premio')).toBeUndefined();
  });

  it('premio zero o negativo: come senza premio', () => {
    for (const importo of [0, -500]) {
      const result = calc.calcolaStipendioNetto({ ...baseInput, premioRisultato: { importo } });
      expect(result.premioRisultato).toBeNull();
      expect(result.nettoAnnuo).toBe(senza.nettoAnnuo);
    }
  });

  describe('Premio €3.000 in denaro, RAL 25k', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      premioRisultato: { importo: 3_000 },
    });
    const premio = result.premioRisultato!;

    it('è imponibile INPS per il lavoratore (9,19%)', () => {
      expect(result.contributiInps.imponibilePrevidenziale).toBe(28_000);
      expect(premio.contributiLavoratore).toBeCloseTo(3_000 * ALIQUOTA_INPS, 6);
      expect(premio.quotaDecontribuita).toBe(0);
    });

    it('imposta sostitutiva 1% sul premio al netto dei contributi, entro €5.000', () => {
      expect(premio.agevolabile).toBe(true);
      expect(premio.limite).toBe(5_000);
      expect(premio.aliquotaSostitutiva).toBe(0.01);
      expect(premio.imponibileSostitutiva).toBeCloseTo(3_000 * (1 - ALIQUOTA_INPS), 6);
      expect(premio.impostaSostitutiva).toBeCloseTo(3_000 * (1 - ALIQUOTA_INPS) * 0.01, 6);
      expect(premio.imponibileOrdinario).toBe(0);
    });

    it('non concorre al reddito complessivo: IRPEF, detrazioni, addizionali e bonus invariati', () => {
      expect(result.irpef.imponibileIrpef).toBeCloseTo(senza.irpef.imponibileIrpef, 6);
      expect(result.irpefFinale).toBeCloseTo(senza.irpefFinale, 6);
      expect(result.addizionali.totaleAddizionali).toBeCloseTo(
        senza.addizionali.totaleAddizionali,
        6,
      );
      expect(result.totaleBonus).toBeCloseTo(senza.totaleBonus, 6);
      expect(result.riepilogoDetrazioni.totale).toBeCloseTo(senza.riepilogoDetrazioni.totale, 6);
    });

    it('il netto aumenta del premio meno contributi e imposta sostitutiva', () => {
      expect(result.nettoAnnuo - senza.nettoAnnuo).toBeCloseTo(
        3_000 - premio.contributiLavoratore - premio.impostaSostitutiva,
        6,
      );
    });

    it('voci: entrata in busta e trattenuta dedicata', () => {
      expect(entrata(result, 'Premio di risultato')).toMatchObject({
        importo: 3_000,
        categoria: 'premioRisultato',
        pagatore: 'datore',
        destinazione: 'netto',
      });
      expect(trattenuta(result, 'Imposta sostitutiva premio')).toMatchObject({
        importo: premio.impostaSostitutiva,
        categoria: 'impostaSostitutiva',
      });
      expect(entrateDi(result, 'premioRisultato')).toBe(3_000);
    });

    it('è imponibile INPS anche per il datore, non per il TFR', () => {
      const d = result.contributiDatore;
      expect(d.contributiInpsLordi).toBeCloseTo(28_000 * d.aliquotaInps, 6);
      expect(d.decontribuzionePremio).toBe(0);
      expect(d.tfrLordo).toBeCloseTo(senza.contributiDatore.tfrLordo, 6);
      // Lo 0,50% IVS versato sul premio è recuperato sul TFR, come per gli altri imponibili
      expect(d.riduzioneTfr - senza.contributiDatore.riduzioneTfr).toBeCloseTo(3_000 * 0.005, 6);
      expect(result.costoAziendale - senza.costoAziendale).toBeCloseTo(
        3_000 * (1 + d.aliquotaInps - 0.005),
        6,
      );
    });

    it('il risparmio stimato è il netto in più rispetto alla tassazione ordinaria', () => {
      const ordinario = calc.calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: { importo: 3_000, redditoAnnoPrecedenteEntroLimite: false },
      });
      expect(premio.risparmioFiscaleStimato).toBeGreaterThan(premio.impostaSostitutiva);
      expect(result.nettoAnnuo - ordinario.nettoAnnuo).toBeCloseTo(
        premio.risparmioFiscaleStimato,
        6,
      );
    });
  });

  describe('Premio €7.000: eccedenza oltre il limite tassata ordinariamente', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      premioRisultato: { importo: 7_000 },
    });
    const premio = result.premioRisultato!;
    const nettoContributi = 7_000 * (1 - ALIQUOTA_INPS);

    it('imposta sostitutiva su €5.000, il resto a IRPEF ordinaria', () => {
      expect(premio.imponibileSostitutiva).toBe(5_000);
      expect(premio.impostaSostitutiva).toBeCloseTo(50, 6);
      expect(premio.imponibileOrdinario).toBeCloseTo(nettoContributi - 5_000, 6);
      expect(result.irpef.imponibileIrpef - senza.irpef.imponibileIrpef).toBeCloseTo(
        nettoContributi - 5_000,
        6,
      );
    });

    it('il limite si confronta con il premio al netto dei contributi (Circ. AdE 28/E/2016)', () => {
      // €5.500 lordi lasciano €4.994,55 netti, tutti a imposta sostitutiva
      const sotto = calc.calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: { importo: 5_500 },
      });
      expect(sotto.premioRisultato!.imponibileSostitutiva).toBeCloseTo(
        5_500 * (1 - ALIQUOTA_INPS),
        6,
      );
      expect(sotto.premioRisultato!.imponibileOrdinario).toBe(0);
    });
  });

  describe('Reddito anno precedente oltre €80.000: tassazione ordinaria', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      premioRisultato: {
        importo: 3_000,
        redditoAnnoPrecedenteEntroLimite: false,
        coinvolgimentoParitetico: true,
      },
    });
    const premio = result.premioRisultato!;

    it('niente imposta sostitutiva né decontribuzione', () => {
      expect(premio.agevolabile).toBe(false);
      expect(premio.limite).toBe(0);
      expect(premio.imponibileSostitutiva).toBe(0);
      expect(premio.impostaSostitutiva).toBe(0);
      expect(premio.quotaDecontribuita).toBe(0);
      expect(premio.risparmioFiscaleStimato).toBe(0);
      expect(trattenuta(result, 'Imposta sostitutiva premio')).toBeUndefined();
      expect(result.contributiDatore.decontribuzionePremio).toBe(0);
    });

    it('il premio concorre al reddito complessivo come la RAL', () => {
      const conRal = calc.calcolaStipendioNetto({ ...baseInput, ral: 28_000 });
      expect(premio.imponibileOrdinario).toBeCloseTo(3_000 * (1 - ALIQUOTA_INPS), 6);
      expect(result.irpef.imponibileIrpef).toBeCloseTo(conRal.irpef.imponibileIrpef, 6);
      expect(result.nettoAnnuo).toBeCloseTo(conRal.nettoAnnuo, 6);
    });

    it('la conversione in welfare oltre il limite è reddito in natura imponibile', () => {
      const convertito = calc.calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: {
          importo: 3_000,
          quotaConvertitaWelfare: 1_000,
          redditoAnnoPrecedenteEntroLimite: false,
        },
      });
      expect(convertito.premioRisultato).toMatchObject({
        quotaDenaro: 2_000,
        quotaWelfare: 0,
        conversioniTassate: 1_000,
      });
      expect(convertito.contributiInps.imponibilePrevidenziale).toBe(28_000);
      expect(convertito.irpef.imponibileIrpef).toBeCloseTo(result.irpef.imponibileIrpef, 6);
      expect(convertito.nettoAnnuo).toBeCloseTo(result.nettoAnnuo - 1_000, 6);
      expect(entrata(convertito, 'Premio convertito oltre il limite')).toMatchObject({
        importo: 1_000,
        destinazione: 'inNatura',
      });
    });
  });

  describe('Conversione in welfare (c. 184)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      premioRisultato: { importo: 3_000, quotaConvertitaWelfare: 1_000 },
    });
    const premio = result.premioRisultato!;

    it('la quota convertita è esente da imposte e contributi', () => {
      expect(premio.quotaDenaro).toBe(2_000);
      expect(premio.quotaWelfare).toBe(1_000);
      expect(premio.conversioniTassate).toBe(0);
      expect(result.contributiInps.imponibilePrevidenziale).toBe(27_000);
      expect(premio.contributiLavoratore).toBeCloseTo(2_000 * ALIQUOTA_INPS, 6);
      expect(premio.imponibileSostitutiva).toBeCloseTo(2_000 * (1 - ALIQUOTA_INPS), 6);
      expect(result.irpef.imponibileIrpef).toBeCloseTo(senza.irpef.imponibileIrpef, 6);
    });

    it('arriva al percepito, non al netto', () => {
      expect(entrata(result, 'Premio convertito in welfare')).toMatchObject({
        importo: 1_000,
        categoria: 'premioRisultato',
        destinazione: 'esente',
      });
      expect(result.totalePercepito - result.nettoAnnuo).toBeCloseTo(1_000, 6);
      expect(result.nettoMensilePercepito - result.nettoMensile).toBeCloseTo(1_000 / 12, 6);
    });

    it('le conversioni concorrono al limite di €5.000 (Ris. AdE 22/E/2026)', () => {
      const oltre = calc.calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: { importo: 7_000, quotaConvertitaWelfare: 6_000 },
      });
      const p = oltre.premioRisultato!;
      expect(p.quotaWelfare).toBe(5_000);
      expect(p.conversioniTassate).toBe(1_000);
      expect(p.quotaDenaro).toBe(1_000);
      // Denaro e conversioni oltre il limite sono imponibili INPS
      expect(oltre.contributiInps.imponibilePrevidenziale).toBe(27_000);
      expect(p.contributiLavoratore).toBeCloseTo(1_000 * ALIQUOTA_INPS, 6);
      // Il limite è esaurito dal welfare: il denaro è tutto a IRPEF ordinaria
      expect(p.imponibileSostitutiva).toBe(0);
      expect(p.imponibileOrdinario).toBeCloseTo(1_000 * (1 - ALIQUOTA_INPS), 6);
      expect(oltre.irpef.imponibileIrpef - senza.irpef.imponibileIrpef).toBeCloseTo(
        2_000 * (1 - ALIQUOTA_INPS),
        6,
      );
      expect(oltre.totalePercepito - oltre.nettoAnnuo).toBe(5_000);
    });

    it('le quote convertite non superano il premio', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: {
          importo: 3_000,
          quotaConvertitaWelfare: 2_500,
          quotaConvertitaPrevidenza: 2_500,
        },
      });
      expect(result.premioRisultato).toMatchObject({
        quotaDenaro: 0,
        quotaWelfare: 2_500,
        quotaPrevidenza: 500,
        contributiLavoratore: 0,
        imponibileSostitutiva: 0,
        impostaSostitutiva: 0,
      });
      expect(result.contributiInps.imponibilePrevidenziale).toBe(25_000);
      expect(result.nettoAnnuo).toBeCloseTo(senza.nettoAnnuo, 6);
    });
  });

  describe('Conversione in previdenza complementare (c. 184-bis)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      premioRisultato: { importo: 3_000, quotaConvertitaPrevidenza: 1_000 },
    });

    it('è esente, accantonata e fuori dal plafond di €5.300', () => {
      expect(result.premioRisultato).toMatchObject({
        quotaDenaro: 2_000,
        quotaPrevidenza: 1_000,
        conversioniTassate: 0,
      });
      expect(result.fondoPensioneIntegrativo).toBeNull();
      expect(entrata(result, 'Premio convertito in previdenza')).toMatchObject({
        importo: 1_000,
        destinazione: 'accantonata',
      });
      expect(result.totalePercepito).toBeCloseTo(result.nettoAnnuo, 6);
      expect(result.irpef.imponibileIrpef).toBeCloseTo(senza.irpef.imponibileIrpef, 6);
    });

    it('non riduce la deduzione del fondo pensione', () => {
      const conFondo = calc.calcolaStipendioNetto({
        ...baseInput,
        fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: 250_000 },
        premioRisultato: { importo: 3_000, quotaConvertitaPrevidenza: 1_000 },
      });
      expect(conFondo.fondoPensioneIntegrativo!.totaleContributi).toBe(5_000);
      expect(conFondo.fondoPensioneIntegrativo!.deduzioneEffettiva).toBe(5_000);
    });

    it('il datore versa il contributo di solidarietà del 10% (art. 16 D.Lgs. 252/2005)', () => {
      const d = result.contributiDatore;
      expect(d.baseContributoSolidarieta).toBe(1_000);
      expect(d.contributoSolidarieta).toBeCloseTo(100, 6);
      expect(result.costoAziendale - senza.costoAziendale).toBeCloseTo(
        3_000 + 2_000 * (d.aliquotaInps - 0.005) + 100,
        6,
      );
    });
  });

  describe('Coinvolgimento paritetico: decontribuzione su €800 (art. 55 D.L. 50/2017)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      premioRisultato: { importo: 3_000, coinvolgimentoParitetico: true },
    });
    const premio = result.premioRisultato!;

    it('il lavoratore non versa contributi sui primi €800', () => {
      expect(premio.quotaDecontribuita).toBe(800);
      expect(result.contributiInps.imponibilePrevidenziale).toBe(27_200);
      expect(premio.contributiLavoratore).toBeCloseTo(2_200 * ALIQUOTA_INPS, 6);
      expect(premio.imponibileSostitutiva).toBeCloseTo(3_000 - 2_200 * ALIQUOTA_INPS, 6);
    });

    it('il datore riduce di 20 punti l’aliquota sugli €800, sul resto paga per intero', () => {
      const d = result.contributiDatore;
      expect(d.contributiInpsLordi).toBeCloseTo(28_000 * d.aliquotaInps, 6);
      expect(d.decontribuzionePremio).toBeCloseTo(800 * 0.2, 6);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(
        d.contributiInpsLordi - 160 + d.addizionaleNaspi + d.contributoSolidarieta,
        6,
      );
    });

    it('con un premio in denaro sotto €800 la quota è il premio stesso', () => {
      const piccolo = calc.calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: {
          importo: 1_000,
          quotaConvertitaWelfare: 500,
          coinvolgimentoParitetico: true,
        },
      });
      expect(piccolo.premioRisultato!.quotaDecontribuita).toBe(500);
      expect(piccolo.premioRisultato!.contributiLavoratore).toBe(0);
      expect(piccolo.contributiDatore.decontribuzionePremio).toBeCloseTo(100, 6);
    });

    it('la decontribuzione non tocca il massimale: imponibile datore per intero', () => {
      const alto = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        premioRisultato: { importo: 3_000, coinvolgimentoParitetico: true },
      });
      // Il massimale (€122.295) è già superato: niente contributi marginali sul premio
      expect(alto.premioRisultato!.contributiLavoratore).toBe(0);
      expect(alto.premioRisultato!.imponibileSostitutiva).toBe(3_000);
      expect(alto.contributiDatore.decontribuzionePremio).toBeCloseTo(160, 6);
    });
  });

  it('apprendistato: la riduzione datore non supera l’aliquota agevolata', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      tipoContratto: 'apprendistato',
      premioRisultato: { importo: 3_000, coinvolgimentoParitetico: true },
    });
    const d = result.contributiDatore;
    expect(d.aliquotaInps).toBeLessThan(0.2);
    expect(d.decontribuzionePremio).toBeCloseTo(800 * d.aliquotaInps, 6);
  });

  it('con premio alto e RAL bassa il regime resta conveniente', () => {
    for (const ral of [15_000, 20_000, 30_000, 45_000, 60_000]) {
      const agevolato = calc.calcolaStipendioNetto({
        ...baseInput,
        ral,
        premioRisultato: { importo: 5_000 },
      });
      const ordinario = calc.calcolaStipendioNetto({
        ...baseInput,
        ral,
        premioRisultato: { importo: 5_000, redditoAnnoPrecedenteEntroLimite: false },
      });
      expect(agevolato.nettoAnnuo).toBeGreaterThan(ordinario.nettoAnnuo);
      expect(agevolato.nettoAnnuo - ordinario.nettoAnnuo).toBeCloseTo(
        agevolato.premioRisultato!.risparmioFiscaleStimato,
        6,
      );
    }
  });
});

describe('14 mensilità, altriRedditi, altreDetrazioni', () => {
  it('14 mensilità: 12 × nettoMensile + 2 × quattordicesima = nettoAnnuo', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      mensilita: 14,
    });
    expect(result.nettoMensile * 12 + result.nettoMensilitaAggiuntiva * 2).toBeCloseTo(
      result.nettoAnnuo,
      6,
    );
    expect(result.mensilita).toBe(14);
  });

  it('14 mensilità produce netto mensile inferiore a 13 mensilità', () => {
    const result13 = calc.calcolaStipendioNetto({ ...baseInput, mensilita: 13 });
    const result14 = calc.calcolaStipendioNetto({ ...baseInput, mensilita: 14 });
    expect(result14.nettoMensile).toBeLessThan(result13.nettoMensile);
    expect(result14.nettoMensilitaAggiuntiva).toBeLessThan(result13.nettoMensilitaAggiuntiva);
    // Ma il netto annuo è lo stesso
    expect(result14.nettoAnnuo).toBeCloseTo(result13.nettoAnnuo, 0);
  });

  it('altriRedditi aumentano il reddito complessivo e la tassazione', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseInput);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      altriRedditi: 10_000,
    });
    // Più IRPEF, meno netto
    expect(resultCon.irpef.irpefLorda).toBeGreaterThan(resultSenza.irpef.irpefLorda);
    expect(resultCon.nettoAnnuo).toBeLessThan(resultSenza.nettoAnnuo);
  });

  it('altreDetrazioni riducono IRPEF netta', () => {
    const resultSenza = calc.calcolaStipendioNetto(baseInput);
    const resultCon = calc.calcolaStipendioNetto({
      ...baseInput,
      altreDetrazioni: 1_000,
    });
    expect(resultCon.irpefNetta).toBeLessThan(resultSenza.irpefNetta);
    expect(resultCon.nettoAnnuo).toBeGreaterThan(resultSenza.nettoAnnuo);
  });

  it('riepilogoDetrazioni.totale include tutte le voci', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      coniuge: { redditoAnnuo: 0 },
      altreDetrazioni: 500,
    });
    expect(result.riepilogoDetrazioni.totale).toBeCloseTo(
      result.riepilogoDetrazioni.lavoroDipendente +
        result.riepilogoDetrazioni.carichiFamiliari +
        result.riepilogoDetrazioni.cuneoFiscale +
        result.riepilogoDetrazioni.altre,
      2,
    );
  });
});

describe('Limiti alle detrazioni per oneri', () => {
  const imponibileDipendente = calc.calcolaStipendioNetto(baseInput).irpef.imponibileIrpef;
  const conReddito = (reddito: number): InputCalcoloStipendio => ({
    ...baseInput,
    altriRedditi: reddito - imponibileDipendente,
    oneriDetraibili: [{ tipo: 'art15', spesa: 10_000 }],
  });

  it.each([
    [75_000, 1_900],
    [75_000.01, 1_330],
    [100_000, 1_330],
    [100_000.01, 760],
    [120_000, 760],
    [150_000, 570],
    [200_000, 760 / 3],
    [200_000.01, 0],
    [240_000, 0],
    [245_000, 0],
  ])('calcola la detrazione con reddito di %d €', (reddito, attesa) => {
    const input = conReddito(reddito);
    const result = calc.calcolaStipendioNetto(input);
    const senzaOneri = calc.calcolaStipendioNetto({ ...input, oneriDetraibili: [] });

    expect(result.riepilogoDetrazioni.altre).toBeCloseTo(attesa, 6);
    expect(senzaOneri.irpefFinale - result.irpefFinale).toBeCloseTo(attesa, 6);
    expect(result.nettoAnnuo - senzaOneri.nettoAnnuo).toBeCloseTo(attesa, 6);
  });

  it.each([
    // Fino al 2025 la riduzione fissa non si applica
    ['senza', { sogliaReddito: Infinity, importo: 0 }, 760 * (35 / 120)],
    ['con', PARAMETRI_2026.oneriDetraibili.riduzioneFissa, 0],
  ] as const)('%s riduzione fissa per i redditi alti', (_, riduzioneFissa, attesa) => {
    const result = new CalcolatoreStipendio({
      ...PARAMETRI_2026,
      oneriDetraibili: { ...PARAMETRI_2026.oneriDetraibili, riduzioneFissa },
    }).calcolaStipendioNetto(conReddito(205_000));
    expect(result.riepilogoDetrazioni.altre).toBeCloseTo(attesa, 6);
  });

  it('usa i redditi a imposta sostitutiva ai fini del massimale anche fuori dalle regioni agevolate', () => {
    const input = conReddito(74_000);
    const result = calc.calcolaStipendioNetto({
      ...input,
      redditiSostitutivi: { cedolareSecca: 1_000, regimeForfettario: 500, mance: 500 },
    });

    expect(result.irpef.imponibileIrpef).toBe(74_000);
    expect(result.riepilogoDetrazioni.oneri?.massimale?.spesa).toBe(7_000);
  });

  it('conta i figli fiscalmente a carico di ogni età, senza ripartire il coefficiente', () => {
    const figlioMinore = { eta: 8, disabile: false, mesiCarico: 1, percentualeCarico: 50 };
    const figlioAdulto = { eta: 31, disabile: false, redditoAnnuo: 2_840.51 };
    const figlioNonACarico = { eta: 25, disabile: true, redditoAnnuo: 2_840.52 };
    const input = conReddito(110_000);
    const massimale = (figli: InputCalcoloStipendio['figli']) =>
      calc.calcolaStipendioNetto({ ...input, figli }).riepilogoDetrazioni.oneri?.massimale;

    expect(massimale([figlioMinore])).toEqual({ spesa: 5_600, coefficienteFamiliare: 0.7 });
    expect(massimale([figlioMinore, figlioAdulto, figlioNonACarico])).toEqual({
      spesa: 6_800,
      coefficienteFamiliare: 0.85,
    });
    expect(massimale([{ ...figlioAdulto, disabile: true }])).toEqual({
      spesa: 8_000,
      coefficienteFamiliare: 1,
    });
    expect(massimale([figlioMinore, figlioAdulto, { ...figlioMinore, eta: 3 }])?.spesa).toBe(8_000);
    expect(massimale([{ ...figlioMinore, mesiCarico: 0 }])?.spesa).toBe(4_000);
  });

  it('applica in successione le tre riduzioni con oneri soggetti a limiti diversi', () => {
    const result = calc.calcolaStipendioNetto({
      ...conReddito(205_000),
      altreDetrazioni: 200,
      oneriDetraibili: [
        { tipo: 'art15', spesa: 10_000 },
        { tipo: 'mutuiDal2022Al2024', spesa: 4_000 },
        { tipo: 'assicurazioniFinoAl2024', spesa: 1_000 },
        { tipo: 'altri', spesa: 1_000, aliquota: 50 },
      ],
    });
    const detrazioni = result.riepilogoDetrazioni;
    expect(detrazioni.oneri?.detrazioneIniziale).toBe(3_350);
    expect(detrazioni.oneri?.riduzioneMassimale).toBe(1_330);
    expect(detrazioni.oneri?.riduzioneReddito).toBeCloseTo(760 * (85 / 120), 6);
    expect(detrazioni.oneri?.riduzioneFissa).toBe(440);
    expect(detrazioni.altre).toBeCloseTo(760 * (35 / 120) + 760 + 500 - 440 + 200, 6);
  });

  it('imputa prima il mutuo dal 2025 e applica i 440 € anche a donazioni e premi calamità ammessi', () => {
    const oneriDetraibili: NonNullable<InputCalcoloStipendio['oneriDetraibili']> = [
      { tipo: 'art15', spesa: 4_000 },
      { tipo: 'mutuiDal2025', spesa: 4_000 },
      { tipo: 'partiti', spesa: 500 },
      { tipo: 'assicurazioniSuperbonus', spesa: 500 },
    ];
    const result = calc.calcolaStipendioNetto({ ...conReddito(240_000), oneriDetraibili });
    expect(result.riepilogoDetrazioni.oneri?.riduzioneFissa).toBe(440);
    expect(result.riepilogoDetrazioni.altre).toBe(3_000 * 0.19 + 500 * 0.26 + 500 * 0.9 - 440);
  });

  it('limita i 440 € alle sole detrazioni interessate e conserva le altre detrazioni', () => {
    const result = calc.calcolaStipendioNetto({
      ...conReddito(250_000),
      altreDetrazioni: 300,
      oneriDetraibili: [
        { tipo: 'partiti', spesa: 500 },
        { tipo: 'assicurazioniSuperbonus', spesa: 100 },
        { tipo: 'altri', spesa: 100, aliquota: 50 },
      ],
    });
    expect(result.riepilogoDetrazioni.oneri?.riduzioneFissa).toBe(220);
    expect(result.riepilogoDetrazioni.altre).toBe(350);
  });

  it('conteggia nel trattamento integrativo solo i mutui stipulati entro il 2021', () => {
    const input = { ...baseInput, ral: 20_000 / 0.9081, rateDetrazioniFinoAl2021: 1_250 };
    const mutuo2021 = calc.calcolaStipendioNetto({
      ...input,
      oneriDetraibili: [{ tipo: 'mutuiFinoAl2021', spesa: 4_000 }],
    });
    const mutuo2022 = calc.calcolaStipendioNetto({
      ...input,
      oneriDetraibili: [{ tipo: 'mutuiDal2022Al2024', spesa: 4_000 }],
    });

    expect(mutuo2021.riepilogoDetrazioni.altre).toBe(2_010);
    expect(mutuo2022.riepilogoDetrazioni.altre).toBe(2_010);
    expect(mutuo2021.trattamentoIntegrativo.importo).toBeCloseTo(52.31);
    expect(mutuo2022.trattamentoIntegrativo.importo).toBe(0);
  });
});

describe('Retribuzione variabile', () => {
  it.each([12, 14])('entra nei totali annui e resta fuori dalle %i mensilità', (mensilita) => {
    const input = { ...baseInput, mensilita, ral: 35_000 };
    const fisso = calc.calcolaStipendioNetto(input);
    const result = calc.calcolaStipendioNetto({
      ...input,
      retribuzioneVariabile: 5_000,
      retribuzioneVariabileUtileTfr: 5_000,
    });
    // Attraversa la soglia del cuneo e riproduce il trattamento contributivo e fiscale della RAL.
    const ricalcolo = calc.calcolaStipendioNetto({ ...input, ral: 40_000 });

    expect(result.ral).toBe(35_000);
    expect(entrateDi(result, 'retribuzione')).toBe(35_000);
    expect(entrateDi(result, 'retribuzioneVariabile')).toBe(5_000);
    expect(result.contributiInps).toEqual(ricalcolo.contributiInps);
    expect(result.contributiDatore).toEqual(ricalcolo.contributiDatore);
    expect(result.irpef).toEqual(ricalcolo.irpef);
    expect(result.irpefFinale).toBe(ricalcolo.irpefFinale);
    expect(result.addizionali).toEqual(ricalcolo.addizionali);
    expect(result.aliquotaEffettiva).toBe(ricalcolo.aliquotaEffettiva);
    expect(result.nettoAnnuo).toBeCloseTo(ricalcolo.nettoAnnuo, 6);
    expect(result.costoAziendale).toBeCloseTo(ricalcolo.costoAziendale, 6);
    expect(result.bustePaga).toEqual(fisso.bustePaga);
    expect(result.nettoMensilePercepito).toBe(fisso.nettoMensilePercepito);
    expect(
      12 * result.nettoMensile +
        (mensilita - 12) * result.nettoMensilitaAggiuntiva +
        result.retribuzioneVariabile!.nettoStimato,
    ).toBeCloseTo(result.nettoAnnuo, 6);
  });

  it('aggiunge al TFR solo la quota utile indicata', () => {
    const input = { ...baseInput, retribuzioneVariabile: 2_000 };
    const senzaQuota = calc.calcolaStipendioNetto(input);
    const conQuota = calc.calcolaStipendioNetto({
      ...input,
      retribuzioneVariabileUtileTfr: 1_250,
    });

    expect(senzaQuota.contributiDatore.tfrLordo).toBeCloseTo(baseInput.ral / 13.5, 6);
    expect(conQuota.contributiDatore.tfrLordo).toBeCloseTo((baseInput.ral + 1_250) / 13.5, 6);
    expect(conQuota.costoAziendale - senzaQuota.costoAziendale).toBeCloseTo(1_250 / 13.5, 6);
    expect(conQuota.nettoAnnuo).toBe(senzaQuota.nettoAnnuo);
  });

  it('considera nel percepito mensile il bonus mamme spettante sul reddito annuo', () => {
    const input = {
      ...baseInput,
      ral: 44_000,
      lavoratriceMadre: { numeroFigli: 2, etaFiglioPiuPiccolo: 6 },
    };
    const fisso = calc.calcolaStipendioNetto(input);
    const result = calc.calcolaStipendioNetto({ ...input, retribuzioneVariabile: 500 });

    expect(fisso.nettoMensilePercepito - fisso.nettoMensile).toBeCloseTo(60);
    expect(result.nettoMensile).toBe(fisso.nettoMensile);
    expect(result.nettoMensilePercepito).toBe(result.nettoMensile);
  });
});

// ============================================================================
// MENSILITÀ ORDINARIA, TREDICESIMA E QUATTORDICESIMA
// ============================================================================

describe('Mensilità ordinaria, tredicesima e quattordicesima', () => {
  /** Netto di una busta come somma delle sue voci */
  function nettoDalleVoci(busta: OutputCalcoloStipendio['bustePaga']['ordinaria']) {
    return (
      busta.lordo +
      busta.altreEntrate +
      busta.bonus -
      busta.contributiInps -
      busta.fondi -
      busta.irpef -
      busta.addizionali -
      busta.altreTrattenute
    );
  }

  describe('RAL 30k, 13 mensilità', () => {
    const result = calc.calcolaStipendioNetto({ ...baseInput, ral: 30_000, mensilita: 13 });
    const { ordinaria, aggiuntiva } = result.bustePaga;

    it('la tredicesima ha lo stesso lordo delle altre mensilità', () => {
      expect(result.bustePaga.numeroAggiuntive).toBe(1);
      expect(aggiuntiva).not.toBeNull();
      expect(aggiuntiva!.lordo).toBeCloseTo(30_000 / 13, 6);
      expect(ordinaria.lordo).toBeCloseTo(30_000 / 13, 6);
    });

    it('la tredicesima paga i contributi con la stessa aliquota', () => {
      // 2.307,69 × 9,19% = 212,08
      expect(aggiuntiva!.contributiInps).toBeCloseTo((30_000 / 13) * 0.0919, 2);
    });

    it('la tredicesima paga IRPEF sugli scaglioni mensili senza detrazioni', () => {
      // Imponibile 2.095,61 × 12 = 25.147 → primo scaglione 23% → 481,99 al mese
      const imponibile = (30_000 / 13) * (1 - 0.0919);
      expect(aggiuntiva!.imponibileIrpef).toBeCloseTo(imponibile, 2);
      expect(aggiuntiva!.irpefLorda).toBeCloseTo(imponibile * 0.23, 2);
      expect(aggiuntiva!.irpef).toBeCloseTo(imponibile * 0.23, 2);
      expect(aggiuntiva!.detrazioni).toBe(0);
      expect(aggiuntiva!.addizionali).toBe(0);
      expect(aggiuntiva!.bonus).toBe(0);
    });

    it('il netto della tredicesima è lordo − contributi − IRPEF', () => {
      const lordo = 30_000 / 13;
      const contributi = lordo * 0.0919;
      const irpef = (lordo - contributi) * 0.23;
      expect(aggiuntiva!.netto).toBeCloseTo(lordo - contributi - irpef, 2);
      expect(result.nettoMensilitaAggiuntiva).toBeCloseTo(aggiuntiva!.netto, 6);
    });

    it('la mensilità ordinaria riceve detrazioni, addizionali e bonus', () => {
      expect(ordinaria.detrazioni).toBeCloseTo(
        (result.irpef.irpefLorda - result.irpefFinale) / 12,
        6,
      );
      expect(ordinaria.addizionali).toBeCloseTo(result.addizionali.totaleAddizionali / 12, 6);
      expect(ordinaria.bonus).toBeCloseTo(result.totaleBonus / 12, 6);
      expect(ordinaria.irpef).toBeCloseTo(ordinaria.irpefLorda - ordinaria.detrazioni, 6);
    });

    it('il mese ordinario è più alto della media e la tredicesima più bassa', () => {
      const media = result.nettoAnnuo / 13;
      expect(result.nettoMensile).toBeGreaterThan(media);
      expect(result.nettoMensilitaAggiuntiva).toBeLessThan(media);
      expect(result.nettoMensile).toBeCloseTo(ordinaria.netto, 6);
    });

    it('12 × ordinaria + tredicesima = netto annuo, voce per voce', () => {
      const annuo = (voce: keyof typeof ordinaria) => ordinaria[voce] * 12 + aggiuntiva![voce];
      expect(annuo('netto')).toBeCloseTo(result.nettoAnnuo, 6);
      expect(annuo('lordo')).toBeCloseTo(30_000, 6);
      expect(annuo('contributiInps')).toBeCloseTo(result.contributiInps.totaleContributi, 6);
      expect(annuo('imponibileIrpef')).toBeCloseTo(result.irpef.imponibileIrpef, 6);
      expect(annuo('irpefLorda')).toBeCloseTo(result.irpef.irpefLorda, 6);
      expect(annuo('irpef')).toBeCloseTo(result.irpefFinale, 6);
      expect(annuo('addizionali')).toBeCloseTo(result.addizionali.totaleAddizionali, 6);
      expect(annuo('bonus')).toBeCloseTo(result.totaleBonus, 6);
    });

    it('le voci di ogni busta sommano al suo netto', () => {
      expect(nettoDalleVoci(ordinaria)).toBeCloseTo(ordinaria.netto, 6);
      expect(nettoDalleVoci(aggiuntiva!)).toBeCloseTo(aggiuntiva!.netto, 6);
    });

    it('il percepito mensile parte dalla mensilità ordinaria', () => {
      expect(result.nettoMensilePercepito).toBeCloseTo(result.nettoMensile, 6);
    });
  });

  describe('12 mensilità', () => {
    const result = calc.calcolaStipendioNetto({ ...baseInput, ral: 30_000, mensilita: 12 });

    it('non ha mensilità aggiuntive e il netto mensile è la media', () => {
      expect(result.bustePaga.numeroAggiuntive).toBe(0);
      expect(result.bustePaga.aggiuntiva).toBeNull();
      expect(result.nettoMensilitaAggiuntiva).toBe(0);
      expect(result.nettoMensile).toBeCloseTo(result.nettoAnnuo / 12, 6);
    });

    it('la mensilità ordinaria riporta tutte le voci annue divise per 12', () => {
      const { ordinaria } = result.bustePaga;
      expect(ordinaria.lordo).toBeCloseTo(2_500, 6);
      expect(ordinaria.contributiInps).toBeCloseTo(result.contributiInps.totaleContributi / 12, 6);
      expect(ordinaria.irpef).toBeCloseTo(result.irpefFinale / 12, 6);
      expect(nettoDalleVoci(ordinaria)).toBeCloseTo(ordinaria.netto, 6);
    });
  });

  describe('14 mensilità', () => {
    const result = calc.calcolaStipendioNetto({ ...baseInput, ral: 42_000, mensilita: 14 });

    it('tredicesima e quattordicesima sono uguali e pesano due volte', () => {
      const { ordinaria, aggiuntiva, numeroAggiuntive } = result.bustePaga;
      expect(numeroAggiuntive).toBe(2);
      expect(aggiuntiva!.lordo).toBeCloseTo(3_000, 6);
      expect(ordinaria.netto * 12 + aggiuntiva!.netto * 2).toBeCloseTo(result.nettoAnnuo, 6);
      expect(ordinaria.irpef * 12 + aggiuntiva!.irpef * 2).toBeCloseTo(result.irpefFinale, 6);
    });
  });

  describe("Reddito basso: le detrazioni azzerano l'IRPEF", () => {
    const result = calc.calcolaStipendioNetto({ ...baseInput, ral: 8_000, mensilita: 13 });

    it("la tredicesima non trattiene IRPEF oltre quella dovuta nell'anno", () => {
      const { ordinaria, aggiuntiva } = result.bustePaga;
      expect(result.irpefFinale).toBe(0);
      expect(aggiuntiva!.irpefLorda).toBeGreaterThan(0);
      expect(aggiuntiva!.irpef).toBe(0);
      expect(aggiuntiva!.detrazioni).toBeCloseTo(aggiuntiva!.irpefLorda, 6);
      expect(ordinaria.irpef).toBe(0);
      expect(ordinaria.netto * 12 + aggiuntiva!.netto).toBeCloseTo(result.nettoAnnuo, 6);
    });
  });

  describe('Altre voci della busta', () => {
    it('fringe benefit, rimborsi tassati e trattenuta auto stanno nelle mensilità ordinarie', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fringeBenefit: {
          rimborsoUtenze: 1_500,
          // I buoni non sono denaro: restano fuori dalle entrate della busta
          buoniAcquisto: 300,
          autoAziendale: { costoKmAci: 0.5, tipoAlimentazione: 'altro', trattenutaDipendente: 600 },
        },
        rimborsiTrasferta: { rimborsoVitto: 500, pagamentiTracciabili: false },
      });
      const { ordinaria, aggiuntiva } = result.bustePaga;
      expect(ordinaria.altreEntrate).toBeCloseTo((1_500 + 500) / 12, 6);
      expect(ordinaria.altreTrattenute).toBeCloseTo(600 / 12, 6);
      expect(aggiuntiva!.altreEntrate).toBe(0);
      expect(aggiuntiva!.altreTrattenute).toBe(0);
      expect(nettoDalleVoci(ordinaria)).toBeCloseTo(ordinaria.netto, 6);
      expect(ordinaria.netto * 12 + aggiuntiva!.netto).toBeCloseTo(result.nettoAnnuo, 6);
    });

    it('la borsa di studio e la sua Gestione Separata stanno nelle mensilità ordinarie', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        borsaDiStudio: { importoAnnuo: 12_000 },
      });
      const { ordinaria, aggiuntiva } = result.bustePaga;
      expect(ordinaria.altreEntrate).toBeCloseTo(12_000 / 12, 6);
      expect(ordinaria.altreTrattenute).toBeCloseTo(
        result.borsaDiStudio!.contributoGestioneSeparataBorsista / 12,
        6,
      );
      expect(nettoDalleVoci(ordinaria)).toBeCloseTo(ordinaria.netto, 6);
      expect(ordinaria.netto * 12 + aggiuntiva!.netto).toBeCloseTo(result.nettoAnnuo, 6);
    });

    it('il fondo pensione grava sulla tredicesima solo se ripartito per mensilità', () => {
      const fondo = { contributoLavoratore: 2, ralLavoratore: 30_000 };
      const su12 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fondoPensioneIntegrativo: fondo,
      });
      const su13 = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        mensilita: 13,
        fondoPensioneIntegrativo: { ...fondo, ripartizionePerMensilita: true },
      });

      expect(su12.bustePaga.aggiuntiva!.fondi).toBe(0);
      expect(su12.bustePaga.ordinaria.fondi).toBeCloseTo(600 / 12, 6);

      expect(su13.bustePaga.aggiuntiva!.fondi).toBeCloseTo(600 / 13, 6);
      expect(su13.bustePaga.ordinaria.fondi).toBeCloseTo(600 / 13, 6);
      // Il contributo dedotto riduce l'imponibile della tredicesima
      expect(su13.bustePaga.aggiuntiva!.imponibileIrpef).toBeCloseTo(
        su12.bustePaga.aggiuntiva!.imponibileIrpef - 600 / 13,
        6,
      );
      for (const result of [su12, su13]) {
        const { ordinaria, aggiuntiva } = result.bustePaga;
        expect(nettoDalleVoci(ordinaria)).toBeCloseTo(ordinaria.netto, 6);
        expect(nettoDalleVoci(aggiuntiva!)).toBeCloseTo(aggiuntiva!.netto, 6);
        expect(ordinaria.netto * 12 + aggiuntiva!.netto).toBeCloseTo(result.nettoAnnuo, 6);
      }
    });

    it("il regime impatriati riduce l'imponibile della tredicesima", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 60_000,
        mensilita: 13,
        regimeImpatriati: true,
      });
      const { ordinaria, aggiuntiva } = result.bustePaga;
      expect(aggiuntiva!.imponibileIrpef).toBeCloseTo(
        (aggiuntiva!.lordo - aggiuntiva!.contributiInps) * 0.5,
        6,
      );
      expect(ordinaria.netto * 12 + aggiuntiva!.netto).toBeCloseTo(result.nettoAnnuo, 6);
    });
  });
});

// ============================================================================
// TEST PROPERTY-BASED (FUZZY)
// ============================================================================

describe('Property-based (fuzzy) tests', () => {
  // Pseudo-random seeded generator for reproducibility
  function seededRandom(seed: number) {
    let s = seed;
    return () => {
      s = (s * 16807 + 0) % 2147483647;
      return s / 2147483647;
    };
  }

  const rng = seededRandom(42);
  const randomRal = () => Math.round(10_000 + rng() * 190_000); // 10k - 200k
  const randomMensilita = () => (rng() > 0.5 ? 14 : 13);

  describe('Invarianti base (100 RAL casuali)', () => {
    const rals = Array.from({ length: 100 }, () => randomRal());

    it('nettoAnnuo > 0 per qualsiasi RAL ≥ 10k', () => {
      for (const ral of rals) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        expect(result.nettoAnnuo).toBeGreaterThan(0);
      }
    });

    it('nettoAnnuo < RAL per redditi medi/alti (RAL ≥ 25k)', () => {
      // Per RAL basse, il netto può superare la RAL grazie a trattamento integrativo + cuneo fiscale
      for (const ral of rals.filter((r) => r >= 25_000)) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        expect(result.nettoAnnuo).toBeLessThan(ral);
      }
    });

    it('12 × nettoMensile + mensilità aggiuntive = nettoAnnuo (esattamente)', () => {
      for (const ral of rals) {
        const mensilita = randomMensilita();
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral, mensilita });
        expect(
          result.nettoMensile * 12 + result.nettoMensilitaAggiuntiva * (mensilita - 12),
        ).toBeCloseTo(result.nettoAnnuo, 6);
        expect(result.bustePaga.numeroAggiuntive).toBe(mensilita - 12);
      }
    });

    it('irpefLorda = somma esatta degli scaglioni', () => {
      for (const ral of rals) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        const somma = result.irpef.dettaglioScaglioni.reduce(
          (acc, s) => acc + s.impostaScaglione,
          0,
        );
        expect(result.irpef.irpefLorda).toBeCloseTo(somma, 6);
      }
    });

    it('irpefNetta ≥ 0 sempre', () => {
      for (const ral of rals) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        expect(result.irpefNetta).toBeGreaterThanOrEqual(0);
      }
    });

    it('irpefFinale ≥ 0 sempre', () => {
      for (const ral of rals) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        expect(result.irpefFinale).toBeGreaterThanOrEqual(0);
      }
    });

    it('aliquotaEffettiva ∈ (-1, 1) sempre, e > 0 per RAL ≥ 25k', () => {
      // Per RAL basse, l'aliquota effettiva può essere negativa (bonus > trattenute)
      for (const ral of rals) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        expect(result.aliquotaEffettiva).toBeLessThan(1);
        expect(result.aliquotaEffettiva).toBeGreaterThan(-1);
        if (ral >= 25_000) {
          expect(result.aliquotaEffettiva).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('Monotonia del netto (caso base)', () => {
    it('RAL più alta → netto più alto (senza features opzionali)', () => {
      const rals = [
        10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000, 80_000, 100_000, 150_000,
        200_000,
      ];
      let prevNetto = 0;
      for (const ral of rals) {
        const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
        expect(result.nettoAnnuo).toBeGreaterThan(prevNetto);
        prevNetto = result.nettoAnnuo;
      }
    });
  });

  describe('Ripartizione (50 scenari casuali)', () => {
    // Generatore proprio, per non spostare la sequenza degli altri test
    const rng = seededRandom(7);
    const scenari = Array.from({ length: 50 }, (): InputCalcoloStipendio => {
      const ral = Math.round(10_000 + rng() * 190_000);
      return {
        ...baseInput,
        ral,
        fondoMarioNegri: rng() > 0.7,
        fondoPastore: rng() > 0.7,
        cfmt: rng() > 0.7,
        fasdac: rng() > 0.7,
        fondoEst: rng() > 0.7,
        ...(rng() > 0.7 && {
          fondoPensioneIntegrativo: {
            contributoLavoratore: 2,
            ralLavoratore: ral,
            contributoDatoreLavoro: 1,
            ralDatoreLavoro: ral,
          },
        }),
        ...(rng() > 0.5 && {
          fringeBenefit: {
            buoniAcquisto: Math.round(rng() * 2_000),
            ...(rng() > 0.5 && {
              autoAziendale: {
                costoKmAci: 0.5,
                tipoAlimentazione: 'altro' as const,
                trattenutaDipendente: Math.round(rng() * 1_000),
              },
            }),
          },
        }),
        ...(rng() > 0.5 && {
          rimborsiTrasferta: {
            modalitaRimborso: 'misto' as const,
            trasferte: [
              {
                destinazione: 'italia' as const,
                giorni: 10,
                indennitaGiornaliera: Math.round(rng() * 80),
                vittoAlloggioACarico: 'uno' as const,
              },
            ],
            rimborsoVitto: Math.round(rng() * 1_000),
            pagamentiTracciabili: rng() > 0.5,
          },
        }),
        ...(rng() > 0.5 && {
          benefitNonTassati: {
            buoniPasto: Math.round(rng() * 3_000),
            assistenzaSanitaria: Math.round(rng() * 5_000),
            previdenzaComplementare: Math.round(rng() * 2_000),
          },
        }),
        ...(rng() > 0.7 && {
          rimborsoAffittoNeoassunto: {
            importo: Math.round(rng() * 8_000),
            requisiti: rng() > 0.3,
          },
        }),
        ...(rng() > 0.8 && { borsaDiStudio: { importoAnnuo: 16_243 } }),
        ...(rng() > 0.5 && {
          premioRisultato: {
            importo: Math.round(rng() * 8_000),
            quotaConvertitaWelfare: Math.round(rng() * 3_000),
            quotaConvertitaPrevidenza: Math.round(rng() * 2_000),
            coinvolgimentoParitetico: rng() > 0.5,
            redditoAnnoPrecedenteEntroLimite: rng() > 0.2,
          },
        }),
        tipoContratto: (['indeterminato', 'determinato', 'apprendistato'] as const)[
          Math.floor(rng() * 3)
        ],
        ...(rng() > 0.5 && {
          opzioniDatore: {
            tassoInail: Math.round(rng() * 120) / 10,
            rinnoviTempoDeterminato: Math.floor(rng() * 4),
            apprendistatoFinoA9Dipendenti: rng() > 0.5,
            annoApprendistato: 1 + Math.floor(rng() * 3),
            ...(rng() > 0.5 && {
              esonero: {
                tipo: (['giovani', 'donne', 'personalizzato'] as const)[Math.floor(rng() * 3)],
                percentuale: Math.round(rng() * 100),
                tettoMensile: Math.round(rng() * 800),
                mesi: Math.floor(rng() * 13),
              },
            }),
          },
        }),
      };
    });

    it('i totali sono somme delle voci', () => {
      for (const input of scenari) {
        const result = calc.calcolaStipendioNetto(input);
        const { entrate, trattenute } = result.ripartizione;
        const entrateVerso = (destinazione: string) =>
          somma(entrate.filter((voce) => voce.destinazione === destinazione));
        const percepitiAParte = somma(
          entrate.filter((voce) => percepitaAParte(voce) && voce.categoria !== 'fringeBenefit'),
        );

        expect(somma(entrate.filter((voce) => voce.pagatore === 'datore'))).toBeCloseTo(
          result.costoAziendale,
          6,
        );
        expect(somma(trattenute)).toBeCloseTo(result.totaleTrattenute, 6);
        expect(entrateVerso('netto') - somma(trattenute)).toBeCloseTo(result.nettoAnnuo, 6);
        expect(
          result.nettoAnnuo + entrateVerso('esente') + entrateVerso('buoniServizi'),
        ).toBeCloseTo(result.totalePercepito, 6);
        expect(result.nettoMensile + percepitiAParte / 12).toBeCloseTo(
          result.nettoMensilePercepito,
          6,
        );
        expect([...entrate, ...trattenute].every((voce) => voce.importo > 0)).toBe(true);

        // Le buste paga ripartiscono il netto annuo senza perdere nulla
        const { ordinaria, aggiuntiva, numeroAggiuntive } = result.bustePaga;
        const nettoBusta = (busta: typeof ordinaria) =>
          busta.lordo +
          busta.altreEntrate +
          busta.bonus -
          busta.contributiInps -
          busta.fondi -
          busta.irpef -
          busta.addizionali -
          busta.altreTrattenute;
        expect(numeroAggiuntive).toBe(input.mensilita - 12);
        expect(nettoBusta(ordinaria)).toBeCloseTo(ordinaria.netto, 6);
        expect(ordinaria.irpef).toBeGreaterThanOrEqual(0);
        expect(ordinaria.netto * 12 + (aggiuntiva?.netto ?? 0) * numeroAggiuntive).toBeCloseTo(
          result.nettoAnnuo,
          6,
        );
        if (aggiuntiva) {
          expect(nettoBusta(aggiuntiva)).toBeCloseTo(aggiuntiva.netto, 6);
          expect(aggiuntiva.irpef).toBeLessThanOrEqual(aggiuntiva.irpefLorda + 1e-9);
        }
      }
    });

    it('le voci del datore coincidono con il dettaglio dei contributi datore', () => {
      for (const input of scenari) {
        const result = calc.calcolaStipendioNetto(input);
        const d = result.contributiDatore;

        expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(
          d.contributiInpsLordi -
            d.decontribuzionePremio -
            d.esonero +
            d.addizionaleNaspi +
            d.contributoSolidarieta,
          6,
        );
        expect(d.decontribuzionePremio).toBeLessThanOrEqual(
          0.2 * (result.premioRisultato?.quotaDecontribuita ?? 0) + 1e-9,
        );
        expect(entrateDi(result, 'inail')).toBeCloseTo(d.premioInail, 6);
        expect(entrateDi(result, 'tfr')).toBeCloseTo(d.tfrLordo - d.riduzioneTfr, 6);
        expect(d.esonero).toBeLessThanOrEqual(d.contributiInpsLordi + 1e-9);
      }
    });

    it('le voci del premio di risultato coincidono con il dettaglio', () => {
      for (const input of scenari) {
        const result = calc.calcolaStipendioNetto(input);
        const premio = result.premioRisultato;
        if (!premio) {
          expect(entrateDi(result, 'premioRisultato')).toBe(0);
          continue;
        }
        expect(entrateDi(result, 'premioRisultato')).toBeCloseTo(premio.importo, 6);
        expect(
          premio.quotaDenaro +
            premio.quotaWelfare +
            premio.quotaPrevidenza +
            premio.conversioniTassate,
        ).toBeCloseTo(premio.importo, 6);
        expect(
          premio.quotaWelfare + premio.quotaPrevidenza + premio.imponibileSostitutiva,
        ).toBeLessThanOrEqual(premio.limite + 1e-9);
        expect(premio.imponibileSostitutiva + premio.imponibileOrdinario).toBeCloseTo(
          Math.max(0, premio.quotaDenaro - premio.contributiLavoratore),
          6,
        );
        expect(premio.impostaSostitutiva).toBeCloseTo(premio.imponibileSostitutiva * 0.01, 6);
        if (!premio.agevolabile) {
          expect(premio.imponibileSostitutiva).toBe(0);
          expect(premio.quotaDecontribuita).toBe(0);
        }
      }
    });

    it('le opzioni datore non cambiano il netto', () => {
      for (const input of scenari) {
        const { opzioniDatore, ...senzaOpzioni } = input;
        if (!opzioniDatore) continue;
        expect(calc.calcolaStipendioNetto(input).nettoAnnuo).toBe(
          calc.calcolaStipendioNetto(senzaOpzioni).nettoAnnuo,
        );
      }
    });

    it('le trattenute coincidono con i dettagli del calcolo', () => {
      for (const input of scenari) {
        const result = calc.calcolaStipendioNetto(input);
        const trattenuteDi = (categoria: string) =>
          somma(result.ripartizione.trattenute.filter((voce) => voce.categoria === categoria));
        const previdenza = result.fondoPensioneIntegrativo;

        expect(trattenuteDi('contributi')).toBeCloseTo(
          result.contributiInps.totaleContributi +
            (result.borsaDiStudio?.contributoGestioneSeparataBorsista ?? 0),
          6,
        );
        expect(trattenuteDi('irpef')).toBeCloseTo(result.irpefFinale, 6);
        expect(trattenuteDi('impostaSostitutiva')).toBeCloseTo(
          result.premioRisultato?.impostaSostitutiva ?? 0,
          6,
        );
        expect(trattenuteDi('addizionali')).toBeCloseTo(result.addizionali.totaleAddizionali, 6);
        expect(trattenuteDi('fondi')).toBeCloseTo(
          somma(result.fondiContrattuali.map((fondo) => ({ importo: fondo.contributoAnnuo }))) +
            (previdenza?.contributoLavoratoreAnnuo ?? 0),
          6,
        );
        expect(trattenuteDi('autoAziendale')).toBeCloseTo(
          result.fringeBenefit.trattenutaAutoDipendente,
          6,
        );
      }
    });
  });

  describe('Features opzionali riducono il netto (30 scenari)', () => {
    it('aggiungere Fondo Negri, Pastore, CFMT, FASDAC, Fondo EST o Fondo Pensione non aumenta mai il netto', () => {
      for (let i = 0; i < 30; i++) {
        const ral = randomRal();
        const resultBase = calc.calcolaStipendioNetto({ ...baseInput, ral });

        const resultNegri = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          fondoMarioNegri: true,
        });
        expect(resultNegri.nettoAnnuo).toBeLessThanOrEqual(resultBase.nettoAnnuo);

        const resultPastore = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          fondoPastore: true,
        });
        expect(resultPastore.nettoAnnuo).toBeLessThan(resultBase.nettoAnnuo);

        const resultCfmt = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          cfmt: true,
        });
        expect(resultCfmt.nettoAnnuo).toBeLessThan(resultBase.nettoAnnuo);

        const resultFasdac = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          fasdac: true,
        });
        expect(resultFasdac.nettoAnnuo).toBeLessThan(resultBase.nettoAnnuo);

        const resultFondoEst = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          fondoEst: true,
        });
        expect(resultFondoEst.nettoAnnuo).toBeLessThan(resultBase.nettoAnnuo);

        const resultPensione = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          fondoPensioneIntegrativo: { contributoLavoratore: 2, ralLavoratore: ral },
        });
        expect(resultPensione.nettoAnnuo).toBeLessThan(resultBase.nettoAnnuo);
      }
    });
  });

  describe('Regime Impatriati aumenta il netto (20 scenari)', () => {
    it('attivare il regime impatriati aumenta il netto per RAL ≥ 25k', () => {
      // Per RAL basse la quota esente fa perdere il trattamento integrativo e riduce il cuneo
      for (let i = 0; i < 20; i++) {
        const ral = 25_000 + Math.round(rng() * 175_000);
        const resultSenza = calc.calcolaStipendioNetto({ ...baseInput, ral });
        const resultCon = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          regimeImpatriati: true,
        });
        expect(resultCon.nettoAnnuo).toBeGreaterThan(resultSenza.nettoAnnuo);
      }
    });

    it('esenzione 60% (figli) produce netto ≥ esenzione 50% per RAL ≥ 25k', () => {
      // Per RAL basse, interazioni con cuneo fiscale e trattamento integrativo
      // possono invertire il rapporto (non-monotonia del sistema fiscale)
      for (let i = 0; i < 20; i++) {
        const ral = 25_000 + Math.round(rng() * 175_000);
        const result50 = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          regimeImpatriati: true,
        });
        const result60 = calc.calcolaStipendioNetto({
          ...baseInput,
          ral,
          regimeImpatriati: true,
          regimeImpatriatiMinorenni: true,
        });
        expect(result60.nettoAnnuo).toBeGreaterThanOrEqual(result50.nettoAnnuo);
      }
    });
  });
});

describe('Costo aziendale', () => {
  describe('Caso base: RAL 30k, impiegato senza CIGS', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
    });

    it('deve usare aliquota INPS datore 28,98%', () => {
      expect(aliquotaInpsDatore(result)).toBe(0.2898);
    });

    it('deve calcolare contributi INPS datore correttamente', () => {
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(30_000 * 0.2898, 2);
    });

    it('deve calcolare TFR = RAL / 13,5 meno lo 0,50% IVS recuperato', () => {
      expect(entrateDi(result, 'tfr')).toBeCloseTo(30_000 / 13.5 - 30_000 * 0.005, 2);
      expect(result.contributiDatore.tfrLordo).toBeCloseTo(30_000 / 13.5, 2);
      expect(result.contributiDatore.riduzioneTfr).toBeCloseTo(150, 2);
    });

    it('non deve includere fondi dirigenti né Fondo EST', () => {
      expect(entrateDi(result, 'fondi')).toBe(0);
    });

    it('fringe benefit, rimborsi e welfare devono essere 0 se non presenti', () => {
      expect(entrateDi(result, 'fringeBenefit')).toBe(0);
      expect(entrateDi(result, 'rimborsiTrasferta')).toBe(0);
      expect(entrateDi(result, 'welfare')).toBe(0);
    });

    it('non deve includere addizionale NASpI, INAIL né contributo di solidarietà', () => {
      expect(result.contributiDatore.addizionaleNaspi).toBe(0);
      expect(result.contributiDatore.premioInail).toBe(0);
      expect(result.contributiDatore.contributoSolidarieta).toBe(0);
      expect(entrateDi(result, 'inail')).toBe(0);
    });

    it('deve calcolare totale annuo = RAL + INPS datore + TFR', () => {
      const expected = 30_000 + 30_000 * 0.2898 + 30_000 / 13.5 - 30_000 * 0.005;
      expect(result.costoAziendale).toBeCloseTo(expected, 2);
    });
  });

  describe('Massimale contributivo sulla sola quota IVS', () => {
    it('post-1996 oltre il massimale: solo il 23,81% è limitato a €122.295', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        iscrittoPost1996: true,
      });
      const atteso = 122_295 * 0.2381 + 150_000 * (0.2898 - 0.2381);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(atteso, 2);
      expect(entrateDi(result, 'contributiDatore')).toBeGreaterThan(122_295 * 0.2898);
    });

    it('pre-1996: nessun massimale, aliquota piena su tutto', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        iscrittoPost1996: false,
      });
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(150_000 * 0.2898, 2);
    });

    it('entro il massimale: aliquota piena', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 100_000,
        iscrittoPost1996: true,
      });
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(100_000 * 0.2898, 2);
    });

    it('apprendista oltre il massimale: aliquota forfettaria entro il massimale', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        tipoContratto: 'apprendistato',
        iscrittoPost1996: true,
      });
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(122_295 * 0.1161, 2);
    });
  });

  describe('Con CIGS', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 40_000,
      aziendaConCigs: true,
    });

    it('deve usare aliquota INPS datore con CIGS (29,68%)', () => {
      expect(aliquotaInpsDatore(result)).toBe(0.2968);
    });
  });

  describe('Apprendistato', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 25_000,
      tipoContratto: 'apprendistato',
    });

    it('deve usare aliquota ridotta apprendistato (11,61%)', () => {
      expect(aliquotaInpsDatore(result)).toBe(0.1161);
    });
  });

  describe('Dirigente con fondi CCNL Terziario', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
      fondoMarioNegri: true,
      fondoPastore: true,
      cfmt: true,
      fasdac: true,
    });

    it('deve usare aliquota dirigente (26,54%)', () => {
      expect(aliquotaInpsDatore(result)).toBe(0.2654);
    });

    it('deve includere Fondo Negri datore (15,38% di retribuzione convenzionale)', () => {
      expect(fondo(result, 'fondoMarioNegri')!.contributoDatore).toBeCloseTo(59_224.54 * 0.1538, 2);
    });

    it('deve includere Fondo Pastore datore', () => {
      expect(fondo(result, 'fondoPastore')!.contributoDatore).toBe(4_856.45);
    });

    it('deve includere CFMT datore', () => {
      expect(fondo(result, 'cfmt')!.contributoDatore).toBe(276);
    });

    it('deve includere FASDAC datore (8,07% di retribuzione convenzionale)', () => {
      expect(fondo(result, 'fasdac')!.contributoDatore).toBeCloseTo(45_940 * 0.0807, 2);
    });

    it('il costo aziendale deve includere tutte le voci', () => {
      // Solidarietà 10% su Fondo Negri (previdenza) e FASDAC (sanità), non su Pastore e CFMT
      const expected =
        80_000 +
        80_000 * 0.2654 +
        80_000 / 13.5 -
        80_000 * 0.005 +
        59_224.54 * 0.1538 * 1.1 +
        4_856.45 +
        276 +
        45_940 * 0.0807 * 1.1;
      expect(result.costoAziendale).toBeCloseTo(expected, 0);
    });
  });

  describe('Con fondo pensione integrativo (contributo datore)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 35_000,
      fondoPensioneIntegrativo: {
        contributoLavoratore: 1,
        ralLavoratore: 35_000,
        contributoDatoreLavoro: 2,
        ralDatoreLavoro: 35_000,
      },
    });

    it('deve includere il contributo datore fondo pensione nel costo aziendale', () => {
      expect(entrateDi(result, 'fondi')).toBeCloseTo(700, 2);
    });

    it('il totale deve includere il contributo datore', () => {
      const expected = 35_000 + 35_000 * 0.2898 + 35_000 / 13.5 - 35_000 * 0.005 + 700 * 1.1;
      expect(result.costoAziendale).toBeCloseTo(expected, 0);
    });
  });

  describe('Con fringe benefit', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      fringeBenefit: {
        buoniAcquisto: 500,
        buoniCarburante: 200,
      },
    });

    it('deve includere i fringe benefit nel costo aziendale', () => {
      expect(entrateDi(result, 'fringeBenefit')).toBe(700);
    });

    it('il totale deve includere i fringe benefit', () => {
      expect(result.costoAziendale).toBeGreaterThan(30_000 + 30_000 * 0.2898 + 30_000 / 13.5);
    });
  });

  describe('Con rimborsi trasferta', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      rimborsiTrasferta: {
        modalitaRimborso: 'forfettario',
        trasferte: [{ destinazione: 'italia', giorni: 10 }],
      },
    });

    it('deve includere i rimborsi trasferta nel costo aziendale', () => {
      expect(entrateDi(result, 'rimborsiTrasferta')).toBeCloseTo(46.48 * 10, 2);
    });
  });

  describe('Con benefit non tassati (welfare)', () => {
    const result = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      benefitNonTassati: {
        buoniPasto: 1_500,
        buoniPastoElettronici: true,
        abbonamentoTrasporto: 300,
        serviziWelfare: 800,
      },
    });

    it('deve includere i benefit non tassati nel costo aziendale', () => {
      expect(entrateDi(result, 'welfare')).toBe(1_500 + 300 + 800);
    });

    it('il totale deve includere i benefit non tassati', () => {
      const baseExpected = 30_000 + 30_000 * 0.2898 + 30_000 / 13.5 - 30_000 * 0.005;
      expect(result.costoAziendale).toBeCloseTo(baseExpected + 2_600, 0);
    });
  });

  describe('Addizionale NASpI tempo determinato (art. 2, c. 28, L. 92/2012)', () => {
    it("aggiunge l'1,4% dell'imponibile previdenziale ai contributi datore", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        tipoContratto: 'determinato',
      });
      expect(result.contributiDatore.aliquotaAddizionaleNaspi).toBeCloseTo(0.014, 10);
      expect(result.contributiDatore.addizionaleNaspi).toBeCloseTo(420, 2);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(30_000 * 0.2898 + 420, 2);
    });

    it('aumenta di 0,5 punti per ogni rinnovo (art. 3, c. 2, D.L. 87/2018)', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        tipoContratto: 'determinato',
        opzioniDatore: { rinnoviTempoDeterminato: 2 },
      });
      expect(result.contributiDatore.aliquotaAddizionaleNaspi).toBeCloseTo(0.024, 10);
      expect(result.contributiDatore.addizionaleNaspi).toBeCloseTo(720, 2);
    });

    it("si applica all'intero imponibile, senza massimale", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        tipoContratto: 'determinato',
      });
      expect(result.contributiDatore.addizionaleNaspi).toBeCloseTo(150_000 * 0.014, 2);
    });

    it.each(['indeterminato', 'apprendistato'] as const)('non è dovuta per %s', (tipoContratto) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        tipoContratto,
        opzioniDatore: { rinnoviTempoDeterminato: 3 },
      });
      expect(result.contributiDatore.addizionaleNaspi).toBe(0);
    });

    it.each([
      ['ordinario', 0.014, 0.024],
      ['sostituzione', 0, 0],
      ['stagionale', 0, 0],
      ['stagionaleContrattuale', 0.014, 0.024],
    ] as const)(
      'motivo %s: aliquota %d, %d con due rinnovi (art. 2, c. 29, L. 92/2012)',
      (motivoTempoDeterminato, aliquota, aliquotaRinnovata) => {
        const con = (rinnoviTempoDeterminato: number) =>
          calc.calcolaStipendioNetto({
            ...baseInput,
            ral: 30_000,
            tipoContratto: 'determinato',
            opzioniDatore: { motivoTempoDeterminato, rinnoviTempoDeterminato },
          });
        const [primo, rinnovato] = [con(0), con(2)];

        expect(primo.contributiDatore.addizionaleNaspi).toBeCloseTo(30_000 * aliquota, 6);
        expect(rinnovato.contributiDatore.addizionaleNaspi).toBeCloseTo(
          30_000 * aliquotaRinnovata,
          6,
        );
        expect(rinnovato.nettoAnnuo).toBe(primo.nettoAnnuo);
      },
    );

    it('non cambia il netto', () => {
      const input = { ...baseInput, ral: 30_000, tipoContratto: 'determinato' as const };
      const senza = calc.calcolaStipendioNetto(input);
      const con = calc.calcolaStipendioNetto({
        ...input,
        opzioniDatore: { rinnoviTempoDeterminato: 4 },
      });
      expect(con.nettoAnnuo).toBe(senza.nettoAnnuo);
      expect(con.costoAziendale - senza.costoAziendale).toBeCloseTo(30_000 * 0.02, 2);
    });
  });

  describe('Premio INAIL', () => {
    it("applica il tasso per mille all'imponibile previdenziale", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: { tassoInail: 4 },
      });
      expect(result.contributiDatore.tassoInail).toBeCloseTo(0.004, 10);
      expect(result.contributiDatore.premioInail).toBeCloseTo(120, 2);
      const voce = result.ripartizione.entrate.find((v) => v.categoria === 'inail');
      expect(voce).toEqual({
        descrizione: 'Premio INAIL',
        importo: expect.closeTo(120, 2),
        categoria: 'inail',
        pagatore: 'datore',
        destinazione: 'accantonata',
        aliquota: expect.closeTo(0.004, 10),
      });
    });

    it('comprende i fringe benefit imponibili e non ha massimale', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        fringeBenefit: { buoniAcquisto: 1_500 },
        opzioniDatore: { tassoInail: 10 },
      });
      expect(result.contributiDatore.premioInail).toBeCloseTo(151_500 * 0.01, 2);
    });

    it("per gli apprendisti è compreso nell'aliquota INPS (art. 1, c. 773, L. 296/2006)", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 20_000,
        tipoContratto: 'apprendistato',
        opzioniDatore: { tassoInail: 4 },
      });
      expect(result.contributiDatore.tassoInail).toBe(0);
      expect(entrateDi(result, 'inail')).toBe(0);
    });

    it('non cambia il netto', () => {
      const senza = calc.calcolaStipendioNetto({ ...baseInput, ral: 40_000 });
      const con = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        opzioniDatore: { tassoInail: 12.5 },
      });
      expect(con.nettoAnnuo).toBe(senza.nettoAnnuo);
      expect(con.costoAziendale - senza.costoAziendale).toBeCloseTo(500, 2);
    });
  });

  describe('Contributo di solidarietà 10% (art. 16 D.Lgs. 252/2005)', () => {
    it('grava sui contributi datore e welfare al fondo pensione, non su quelli del lavoratore', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 1,
          ralLavoratore: 30_000,
          contributoDatoreLavoro: 2,
          ralDatoreLavoro: 30_000,
        },
        benefitNonTassati: { previdenzaComplementare: 1_000 },
      });
      expect(result.contributiDatore.baseContributoSolidarieta).toBeCloseTo(1_600, 2);
      expect(result.contributiDatore.contributoSolidarieta).toBeCloseTo(160, 2);
    });

    it("grava sull'intera assistenza sanitaria pagata come welfare, anche oltre il limite", () => {
      // I contributi datore alle casse sanitarie sono esclusi dall'imponibile previdenziale
      // senza limite (art. 12, c. 4, lett. f, L. 153/1969) e soggetti per intero al 10%
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        benefitNonTassati: { assistenzaSanitaria: 4_000 },
      });
      expect(result.contributiDatore.contributoSolidarieta).toBeCloseTo(400, 2);
    });

    it('non grava su buoni pasto, trasporto e servizi welfare', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        benefitNonTassati: { buoniPasto: 1_500, abbonamentoTrasporto: 300, serviziWelfare: 800 },
      });
      expect(result.contributiDatore.contributoSolidarieta).toBe(0);
    });

    it('rientra nei contributi datore', () => {
      const input = { ...baseInput, ral: 30_000, fondoEst: true };
      const result = calc.calcolaStipendioNetto(input);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(30_000 * 0.2898 + 15.6, 2);
    });
  });

  describe('TFR al netto dello 0,50% IVS (art. 3, c. 15-16, L. 297/1982)', () => {
    it("recupera lo 0,50% sull'imponibile entro il massimale", () => {
      const result = calc.calcolaStipendioNetto({ ...baseInput, ral: 150_000 });
      expect(result.contributiDatore.riduzioneTfr).toBeCloseTo(122_295 * 0.005, 2);
      expect(entrateDi(result, 'tfr')).toBeCloseTo(150_000 / 13.5 - 122_295 * 0.005, 2);
    });

    it('senza massimale per gli iscritti prima del 1996', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 150_000,
        iscrittoPost1996: false,
      });
      expect(result.contributiDatore.riduzioneTfr).toBeCloseTo(150_000 * 0.005, 2);
    });

    it("comprende l'imponibile dei fringe benefit, mentre il TFR resta sulla RAL", () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        fringeBenefit: { buoniAcquisto: 1_500 },
      });
      expect(result.contributiDatore.tfrLordo).toBeCloseTo(30_000 / 13.5, 2);
      expect(result.contributiDatore.riduzioneTfr).toBeCloseTo(31_500 * 0.005, 2);
    });

    it('non si applica agli apprendisti', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 20_000,
        tipoContratto: 'apprendistato',
      });
      expect(result.contributiDatore.riduzioneTfr).toBe(0);
      expect(entrateDi(result, 'tfr')).toBeCloseTo(20_000 / 13.5, 2);
    });
  });

  describe('Esoneri contributivi (D.L. 60/2024)', () => {
    const inps30k = 30_000 * 0.2898;

    it('Bonus Giovani: 100% dei contributi INPS datore fino a €500 al mese', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: { esonero: { tipo: 'giovani' } },
      });
      expect(result.contributiDatore.contributiInpsLordi).toBeCloseTo(inps30k, 2);
      expect(result.contributiDatore.esonero).toBeCloseTo(6_000, 2);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(inps30k - 6_000, 2);
    });

    it.each(['giovaniZes', 'donne', 'zes'] as const)('%s: tetto di €650 al mese', (tipo) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        opzioniDatore: { esonero: { tipo } },
      });
      expect(result.contributiDatore.esonero).toBeCloseTo(7_800, 2);
    });

    it('sotto il tetto esonera tutti i contributi INPS datore', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 15_000,
        opzioniDatore: { esonero: { tipo: 'donne' } },
      });
      expect(result.contributiDatore.esonero).toBeCloseTo(15_000 * 0.2898, 2);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(0, 2);
      // Lo 0,50% IVS non è versato, quindi non si recupera sul TFR (Messaggio INPS 1817/2019)
      expect(result.contributiDatore.riduzioneTfr).toBeCloseTo(0, 6);
    });

    it('rapporta quota e tetto ai mesi di esonero', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: { esonero: { tipo: 'giovani', mesi: 6 } },
      });
      expect(result.contributiDatore.esonero).toBeCloseTo(3_000, 2);
    });

    it('personalizzato: quota e tetto liberi, senza tetto se non indicato', () => {
      const senzaTetto = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: { esonero: { tipo: 'personalizzato', percentuale: 50 } },
      });
      expect(senzaTetto.contributiDatore.esonero).toBeCloseTo(inps30k * 0.5, 2);

      const conTetto = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: {
          esonero: { tipo: 'personalizzato', percentuale: 70, tettoMensile: 300 },
        },
      });
      expect(conTetto.contributiDatore.esonero).toBeCloseTo(3_600, 2);
    });

    it('riduce il recupero dello 0,50% sul TFR in proporzione alla quota esonerata', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: { esonero: { tipo: 'giovani' } },
      });
      expect(result.contributiDatore.riduzioneTfr).toBeCloseTo(150 * (1 - 6_000 / inps30k), 6);
    });

    it('non riduce addizionale NASpI, INAIL e contributo di solidarietà', () => {
      const input: InputCalcoloStipendio = {
        ...baseInput,
        ral: 15_000,
        tipoContratto: 'determinato',
        fondoEst: true,
        opzioniDatore: { tassoInail: 4 },
      };
      const senza = calc.calcolaStipendioNetto(input);
      const con = calc.calcolaStipendioNetto({
        ...input,
        opzioniDatore: { tassoInail: 4, esonero: { tipo: 'personalizzato', percentuale: 100 } },
      });
      expect(con.contributiDatore.addizionaleNaspi).toBeCloseTo(15_000 * 0.014, 6);
      expect(con.contributiDatore.premioInail).toBeCloseTo(senza.contributiDatore.premioInail, 6);
      expect(con.contributiDatore.contributoSolidarieta).toBeCloseTo(15.6, 6);
      expect(entrateDi(con, 'contributiDatore')).toBeCloseTo(15_000 * 0.014 + 15.6, 6);
    });

    it('non cambia il netto', () => {
      const senza = calc.calcolaStipendioNetto({ ...baseInput, ral: 30_000 });
      const con = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        opzioniDatore: { esonero: { tipo: 'giovani' } },
      });
      expect(con.nettoAnnuo).toBe(senza.nettoAnnuo);
      expect(con.costoAziendale).toBeLessThan(senza.costoAziendale);
    });
  });

  describe('Apprendistato in aziende fino a 9 dipendenti (art. 1, c. 773, L. 296/2006)', () => {
    it.each([
      [1, 0.0311],
      [2, 0.0461],
      [3, 0.1161],
      [undefined, 0.1161],
    ])('anno %s: aliquota datore %s', (annoApprendistato, aliquota) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 20_000,
        tipoContratto: 'apprendistato',
        opzioniDatore: { apprendistatoFinoA9Dipendenti: true, annoApprendistato },
      });
      expect(aliquotaInpsDatore(result)).toBe(aliquota);
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(20_000 * aliquota, 2);
    });

    it('non cambia il netto né la quota del lavoratore', () => {
      const input = { ...baseInput, ral: 20_000, tipoContratto: 'apprendistato' as const };
      const senza = calc.calcolaStipendioNetto(input);
      const con = calc.calcolaStipendioNetto({
        ...input,
        opzioniDatore: { apprendistatoFinoA9Dipendenti: true, annoApprendistato: 1 },
      });
      expect(con.contributiInps.totaleContributi).toBe(senza.contributiInps.totaleContributi);
      expect(con.nettoAnnuo).toBe(senza.nettoAnnuo);
    });

    it('non si applica agli altri contratti', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 20_000,
        opzioniDatore: { apprendistatoFinoA9Dipendenti: true, annoApprendistato: 1 },
      });
      expect(aliquotaInpsDatore(result)).toBe(0.2898);
    });
  });

  describe('Il costo aziendale è sempre maggiore della RAL', () => {
    it.each([20_000, 30_000, 50_000, 80_000, 120_000])('RAL %d', (ral) => {
      const result = calc.calcolaStipendioNetto({ ...baseInput, ral });
      expect(result.costoAziendale).toBeGreaterThan(ral);
    });
  });
});

describe('Borsa di Studio come tipo di contratto (dottorato, specializzazione)', () => {
  const borsaInput: InputCalcoloStipendio = {
    ral: 16_243,
    mensilita: 12,
    tipoContratto: 'borsaDiStudio',
    annoFiscale: 2026,
    regione: 'LO',
    comune: 'F205',
  };

  describe('Calcolo base con aliquota piena (35,03%)', () => {
    const result = calc.calcolaStipendioNetto(borsaInput);

    it('il contributo GS borsista deve essere 1/3 del totale (lordo × 35,03% / 3)', () => {
      const expectedBorsista = (16_243 * 0.3503) / 3;
      expect(result.borsaDiStudio).not.toBeNull();
      expect(result.borsaDiStudio!.contributoGestioneSeparataBorsista).toBeCloseTo(
        expectedBorsista,
        2,
      );
    });

    it('il contributo GS ente deve essere 2/3 del totale (lordo × 35,03% × 2/3)', () => {
      const expectedEnte = (16_243 * 0.3503 * 2) / 3;
      expect(result.borsaDiStudio!.contributoGestioneSeparataEnte).toBeCloseTo(expectedEnte, 2);
    });

    it("l'aliquota GS deve essere 35,03%", () => {
      expect(result.borsaDiStudio!.aliquotaGestioneSeparata).toBe(0.3503);
    });

    it('il netto annuo deve essere lordo - GS borsista', () => {
      const expectedNetto = 16_243 - (16_243 * 0.3503) / 3;
      expect(result.nettoAnnuo).toBeCloseTo(expectedNetto, 2);
    });

    it('il netto mensile deve essere netto annuo / 12', () => {
      expect(result.nettoMensile).toBeCloseTo(result.nettoAnnuo / 12, 2);
    });

    it('le mensilità devono essere 12', () => {
      expect(result.mensilita).toBe(12);
    });
  });

  describe('Esenzione IRPEF (Art. 4 L. 476/1984)', () => {
    const result = calc.calcolaStipendioNetto(borsaInput);

    it("l'IRPEF lorda deve essere zero", () => {
      expect(result.irpef.irpefLorda).toBe(0);
    });

    it("l'IRPEF netta deve essere zero", () => {
      expect(result.irpefNetta).toBe(0);
    });

    it("l'IRPEF finale deve essere zero", () => {
      expect(result.irpefFinale).toBe(0);
    });

    it("l'imponibile IRPEF della borsa deve essere zero", () => {
      expect(result.borsaDiStudio!.imponibileIrpef).toBe(0);
    });

    it('le addizionali regionali devono essere zero', () => {
      expect(result.addizionali.addizionaleRegionale).toBe(0);
    });

    it('le addizionali comunali devono essere zero', () => {
      expect(result.addizionali.addizionaleComunale).toBe(0);
    });
  });

  describe('Campi non applicabili devono essere null/zero', () => {
    const result = calc.calcolaStipendioNetto(borsaInput);

    it('non ci sono detrazioni lavoro dipendente', () => {
      expect(result.detrazioniLavoro.detrazioneEffettiva).toBe(0);
    });

    it('non ci sono detrazioni familiari', () => {
      expect(result.detrazioniFamiliari.totaleDetrazioniFamiliari).toBe(0);
    });

    it('non ci sono bonus (cuneo/trattamento integrativo)', () => {
      expect(result.totaleBonus).toBe(0);
    });

    it('non ha fondi contrattuali', () => {
      expect(result.fondiContrattuali).toEqual([]);
    });

    it('il fondo pensione integrativo è null', () => {
      expect(result.fondoPensioneIntegrativo).toBeNull();
    });

    it('il regime impatriati è null', () => {
      expect(result.regimeImpatriati).toBeNull();
    });

    it('il TFR deve essere zero', () => {
      expect(entrateDi(result, 'tfr')).toBe(0);
    });
  });

  describe('Aliquota ridotta (24%) con altra copertura pensionistica', () => {
    const resultRidotta = calc.calcolaStipendioNetto({
      ...borsaInput,
      altraCoperturaPensionistica: true,
    });

    it("l'aliquota GS deve essere 24%", () => {
      expect(resultRidotta.borsaDiStudio!.aliquotaGestioneSeparata).toBe(0.24);
    });

    it('il contributo GS borsista deve essere lordo × 24% / 3', () => {
      const expectedBorsista = (16_243 * 0.24) / 3;
      expect(resultRidotta.borsaDiStudio!.contributoGestioneSeparataBorsista).toBeCloseTo(
        expectedBorsista,
        2,
      );
    });

    it('il netto deve essere superiore rispetto al caso con aliquota piena', () => {
      const resultPiena = calc.calcolaStipendioNetto(borsaInput);
      expect(resultRidotta.nettoAnnuo).toBeGreaterThan(resultPiena.nettoAnnuo);
    });

    it('il netto annuo deve essere lordo - GS borsista (24%)', () => {
      const expectedNetto = 16_243 - (16_243 * 0.24) / 3;
      expect(resultRidotta.nettoAnnuo).toBeCloseTo(expectedNetto, 2);
    });
  });

  describe('Costo per ente', () => {
    const result = calc.calcolaStipendioNetto(borsaInput);

    it('il costo ente deve essere lordo + GS ente (2/3)', () => {
      const expectedCosto = 16_243 + (16_243 * 0.3503 * 2) / 3;
      expect(result.costoAziendale).toBeCloseTo(expectedCosto, 2);
    });

    it('contributi INPS datore = GS ente', () => {
      const expectedEnte = (16_243 * 0.3503 * 2) / 3;
      expect(entrateDi(result, 'contributiDatore')).toBeCloseTo(expectedEnte, 2);
    });
  });

  describe('Aliquota effettiva', () => {
    it("l'aliquota effettiva deve riflettere solo il contributo GS borsista", () => {
      const result = calc.calcolaStipendioNetto(borsaInput);
      const expectedAliquota = (16_243 * 0.3503) / 3 / 16_243;
      expect(result.aliquotaEffettiva).toBeCloseTo(expectedAliquota, 4);
    });
  });

  describe('Borsa con importo diverso (€21.000)', () => {
    const result = calc.calcolaStipendioNetto({
      ...borsaInput,
      ral: 21_000,
    });

    it('il netto annuo deve essere corretto', () => {
      const expectedNetto = 21_000 - (21_000 * 0.3503) / 3;
      expect(result.nettoAnnuo).toBeCloseTo(expectedNetto, 2);
    });

    it('il netto mensile deve essere netto annuo / 12', () => {
      expect(result.nettoMensile).toBeCloseTo(result.nettoAnnuo / 12, 2);
    });
  });
});

describe('Agevolazioni regionali per disabilità', () => {
  it('Veneto: il flag contribuenteDisabile applica lo 0,90% sul reddito complessivo', () => {
    const input: InputCalcoloStipendio = {
      ...baseInput,
      ral: 40_000,
      regione: 'VE',
      comune: 'L781',
    };
    const ordinario = calc.calcolaStipendioNetto(input);
    const agevolato = calc.calcolaStipendioNetto({ ...input, contribuenteDisabile: true });
    expect(ordinario.addizionali.aliquotaRegionale).toBeCloseTo(0.0123, 10);
    expect(agevolato.addizionali.aliquotaRegionale).toBeCloseTo(0.009, 10);
    expect(agevolato.addizionali.addizionaleRegionale).toBeCloseTo(
      ordinario.irpef.imponibileIrpef * 0.009,
      6,
    );
    expect(agevolato.nettoAnnuo).toBeGreaterThan(ordinario.nettoAnnuo);
  });

  it.each([
    { redditoAnnuo: 2_840.51, mesiCarico: 1, aliquota: 0.009 },
    { redditoAnnuo: 2_840.52, mesiCarico: 12, aliquota: 0.0123 },
    { redditoAnnuo: 0, mesiCarico: 0, aliquota: 0.0123 },
  ])(
    'Veneto: coniuge disabile con reddito $redditoAnnuo e $mesiCarico mesi a carico',
    ({ redditoAnnuo, mesiCarico, aliquota }) => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        regione: 'VE',
        comune: 'L781',
        coniuge: { redditoAnnuo, mesiCarico, disabile: true },
      });
      expect(result.addizionali.aliquotaRegionale).toBeCloseTo(aliquota, 10);
    },
  );

  it('Marche: il figlio disabile oltre il limite di reddito a carico non attiva l’aliquota ridotta', () => {
    const input: InputCalcoloStipendio = {
      ...baseInput,
      ral: 40_000,
      regione: 'MA',
      comune: 'A271',
    };
    const ordinario = calc.calcolaStipendioNetto(input);
    const aCarico = calc.calcolaStipendioNetto({
      ...input,
      figli: [{ eta: 25, disabile: true }],
    });
    const nonACarico = calc.calcolaStipendioNetto({
      ...input,
      figli: [{ eta: 25, disabile: true, redditoAnnuo: 5_000 }],
    });
    expect(aCarico.addizionali.aliquotaRegionale).toBeCloseTo(0.0123, 10);
    expect(nonACarico.addizionali.aliquotaRegionale).toBe(ordinario.addizionali.aliquotaRegionale);
  });
});

describe('TFR netto (tassazione separata e rivalutazione)', () => {
  // RAL 30k: quota annua 30.000 / 13,5 − 0,50% × 30.000
  const quota30k = 30_000 / 13.5 - 150;

  describe('Un anno di servizio, TFR in azienda (default)', () => {
    const result = calc.calcolaStipendioNetto({ ...baseInput, ral: 30_000 });
    const tfr = result.tfr!;

    it('è calcolato anche senza opzioni, per un anno in azienda', () => {
      expect(tfr.destinazione).toBe('azienda');
      expect(tfr.anniServizio).toBe(1);
      expect(tfr.quotaAnnua).toBeCloseTo(quota30k, 6);
      expect(tfr.quoteAccantonate).toBeCloseTo(quota30k, 6);
    });

    it('la quota annua è il TFR del costo aziendale', () => {
      const d = result.contributiDatore;
      expect(tfr.quotaAnnua).toBeCloseTo(d.tfrLordo - d.riduzioneTfr, 6);
      expect(tfr.quotaAnnua).toBeCloseTo(entrateDi(result, 'tfr'), 6);
    });

    it('nel primo anno non ci sono rivalutazioni', () => {
      expect(tfr.rivalutazione).toBe(0);
      expect(tfr.impostaSostitutiva).toBe(0);
      expect(tfr.montanteLordo).toBeCloseTo(quota30k, 6);
    });

    it('reddito di riferimento = quota × 12 e aliquota media del primo scaglione', () => {
      expect(tfr.redditoRiferimento).toBeCloseTo(quota30k * 12, 6);
      expect(tfr.aliquota).toBeCloseTo(0.23, 10);
      expect(tfr.impostaLorda).toBeCloseTo(quota30k * 0.23, 6);
    });

    it('applica la detrazione del D.M. 20 marzo 2008 (reddito tra 7.500 e 28.000)', () => {
      const detrazione = 50 + (20 * (28_000 - quota30k * 12)) / 20_500;
      expect(tfr.detrazione).toBeCloseTo(detrazione, 6);
      expect(tfr.detrazione).toBeCloseTo(53.06, 2);
      expect(tfr.imposta).toBeCloseTo(quota30k * 0.23 - detrazione, 6);
    });

    it('netto stimato', () => {
      expect(tfr.nettoTotale).toBeCloseTo(tfr.montanteLordo - tfr.imposta, 6);
      expect(tfr.nettoTotale).toBeCloseTo(1648.67, 2);
      expect(tfr.nettoAnnuo).toBeCloseTo(tfr.nettoTotale, 6);
      expect(tfr.aliquotaEffettiva).toBeCloseTo(tfr.imposta / quota30k, 6);
    });
  });

  describe('Aliquota media per scaglioni', () => {
    it('RAL 50k: reddito di riferimento nel secondo scaglione, senza detrazione', () => {
      const tfr = calc.calcolaStipendioNetto({ ...baseInput, ral: 50_000 }).tfr!;
      const quota = 50_000 / 13.5 - 250;
      const riferimento = quota * 12;
      const irpef = 28_000 * 0.23 + (riferimento - 28_000) * 0.33;
      expect(tfr.redditoRiferimento).toBeCloseTo(riferimento, 6);
      expect(tfr.aliquota).toBeCloseTo(irpef / riferimento, 10);
      expect(tfr.aliquota).toBeCloseTo(0.2624, 4);
      expect(tfr.detrazione).toBe(0);
      expect(tfr.imposta).toBeCloseTo(quota * (irpef / riferimento), 6);
    });

    it('RAL 100k: reddito di riferimento nel terzo scaglione', () => {
      const tfr = calc.calcolaStipendioNetto({ ...baseInput, ral: 100_000 }).tfr!;
      const quota = 100_000 / 13.5 - 500;
      const riferimento = quota * 12;
      const irpef = 28_000 * 0.23 + 22_000 * 0.33 + (riferimento - 50_000) * 0.43;
      expect(tfr.aliquota).toBeCloseTo(irpef / riferimento, 10);
      expect(tfr.aliquota).toBeLessThan(0.43);
      expect(tfr.aliquota).toBeGreaterThan(0.33);
    });

    it('RAL bassa: detrazione piena di 70 euro fino a 7.500 di reddito di riferimento', () => {
      const tfr = calc.calcolaStipendioNetto({ ...baseInput, ral: 8_000 }).tfr!;
      expect(tfr.redditoRiferimento).toBeLessThan(7_500);
      expect(tfr.detrazione).toBe(70);
    });

    it('RAL 36k: detrazione decrescente tra 28.000 e 30.000, zero oltre', () => {
      const tfr36k = calc.calcolaStipendioNetto({ ...baseInput, ral: 36_000 }).tfr!;
      const riferimento = (36_000 / 13.5 - 180) * 12;
      expect(riferimento).toBeGreaterThan(28_000);
      expect(riferimento).toBeLessThan(30_000);
      expect(tfr36k.detrazione).toBeCloseTo((50 * (30_000 - riferimento)) / 2_000, 6);

      const tfr40k = calc.calcolaStipendioNetto({ ...baseInput, ral: 40_000 }).tfr!;
      expect(tfr40k.redditoRiferimento).toBeGreaterThan(30_000);
      expect(tfr40k.detrazione).toBe(0);
    });

    it('apprendista: quota piena senza lo 0,50% IVS', () => {
      const tfr = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 20_000,
        tipoContratto: 'apprendistato',
      }).tfr!;
      expect(tfr.quotaAnnua).toBeCloseTo(20_000 / 13.5, 6);
    });
  });

  describe('Più anni di servizio con rivalutazione (art. 2120 c.c.)', () => {
    const tfr = calc.calcolaStipendioNetto({
      ...baseInput,
      ral: 30_000,
      tfr: { anniServizio: 3, inflazioneAttesa: 2 },
    }).tfr!;

    it('tasso di rivalutazione = 1,5% + 75% dell inflazione', () => {
      expect(tfr.tassoRivalutazione).toBeCloseTo(0.03, 10);
    });

    it('rivaluta il fondo al 31 dicembre precedente, al netto dell imposta sostitutiva 17%', () => {
      // Anno 1: nessuna rivalutazione. Anno 2: sul fondo di un anno. Anno 3: sul fondo di due anni
      const riv2 = quota30k * 0.03;
      const fondo2 = quota30k + riv2 * (1 - 0.17) + quota30k;
      const riv3 = fondo2 * 0.03;
      expect(tfr.rivalutazione).toBeCloseTo(riv2 + riv3, 6);
      expect(tfr.impostaSostitutiva).toBeCloseTo((riv2 + riv3) * 0.17, 6);
      expect(tfr.montanteLordo).toBeCloseTo(fondo2 + riv3 * (1 - 0.17) + quota30k, 6);
    });

    it('le rivalutazioni restano fuori dall imponibile e dal reddito di riferimento', () => {
      expect(tfr.quoteAccantonate).toBeCloseTo(quota30k * 3, 6);
      expect(tfr.redditoRiferimento).toBeCloseTo(quota30k * 12, 6);
      expect(tfr.aliquota).toBeCloseTo(0.23, 10);
      expect(tfr.impostaLorda).toBeCloseTo(quota30k * 3 * 0.23, 6);
    });

    it('la detrazione spetta una sola volta per cessazione', () => {
      expect(tfr.detrazione).toBeCloseTo(53.06, 2);
      expect(tfr.imposta).toBeCloseTo(tfr.impostaLorda - tfr.detrazione, 6);
    });

    it('netto totale e per anno', () => {
      expect(tfr.nettoTotale).toBeCloseTo(tfr.montanteLordo - tfr.imposta, 6);
      expect(tfr.nettoAnnuo).toBeCloseTo(tfr.nettoTotale / 3, 6);
      expect(tfr.aliquotaEffettiva).toBeCloseTo(
        (tfr.imposta + tfr.impostaSostitutiva) / (tfr.quoteAccantonate + tfr.rivalutazione),
        6,
      );
    });

    it('con inflazione negativa la quota variabile è zero', () => {
      const deflazione = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        tfr: { anniServizio: 2, inflazioneAttesa: -1 },
      }).tfr!;
      expect(deflazione.tassoRivalutazione).toBeCloseTo(0.015, 10);
      expect(deflazione.rivalutazione).toBeCloseTo(quota30k * 0.015, 6);
    });

    it('anni non validi: almeno un anno intero', () => {
      expect(
        calc.calcolaStipendioNetto({ ...baseInput, tfr: { anniServizio: 0 } }).tfr!.anniServizio,
      ).toBe(1);
      expect(
        calc.calcolaStipendioNetto({ ...baseInput, tfr: { anniServizio: 2.4 } }).tfr!.anniServizio,
      ).toBe(2);
    });
  });

  describe('TFR al fondo pensione (art. 11, c. 6, D.Lgs. 252/2005)', () => {
    const conAnni = (anniServizio: number) =>
      calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 30_000,
        tfr: { anniServizio, destinazione: 'fondoPensione', inflazioneAttesa: 2 },
      }).tfr!;

    it('niente rivalutazione legale né imposta sostitutiva', () => {
      const tfr = conAnni(10);
      expect(tfr.destinazione).toBe('fondoPensione');
      expect(tfr.tassoRivalutazione).toBe(0);
      expect(tfr.rivalutazione).toBe(0);
      expect(tfr.impostaSostitutiva).toBe(0);
      expect(tfr.montanteLordo).toBeCloseTo(quota30k * 10, 6);
    });

    it('15% fino a 15 anni di partecipazione, senza detrazione', () => {
      const tfr = conAnni(15);
      expect(tfr.aliquota).toBeCloseTo(0.15, 10);
      expect(tfr.detrazione).toBe(0);
      expect(tfr.imposta).toBeCloseTo(quota30k * 15 * 0.15, 6);
      expect(tfr.nettoTotale).toBeCloseTo(quota30k * 15 * 0.85, 6);
    });

    it('meno 0,30 punti per ogni anno oltre il quindicesimo', () => {
      expect(conAnni(16).aliquota).toBeCloseTo(0.147, 10);
      expect(conAnni(20).aliquota).toBeCloseTo(0.135, 10);
      expect(conAnni(35).aliquota).toBeCloseTo(0.09, 10);
    });

    it('minimo 9%', () => {
      expect(conAnni(40).aliquota).toBeCloseTo(0.09, 10);
      expect(conAnni(40).aliquotaEffettiva).toBeCloseTo(0.09, 10);
    });
  });

  describe('Resta fuori dal netto in busta', () => {
    it('le opzioni TFR non cambiano netto, trattenute, percepito e costo aziendale', () => {
      const senza = calc.calcolaStipendioNetto({ ...baseInput, ral: 40_000 });
      const con = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 40_000,
        tfr: { anniServizio: 20, destinazione: 'fondoPensione', inflazioneAttesa: 3 },
      });
      expect(con.nettoAnnuo).toBe(senza.nettoAnnuo);
      expect(con.totaleTrattenute).toBe(senza.totaleTrattenute);
      expect(con.totalePercepito).toBe(senza.totalePercepito);
      expect(con.costoAziendale).toBe(senza.costoAziendale);
      expect(con.ripartizione).toEqual(senza.ripartizione);
    });

    it('la borsa di studio come contratto non matura TFR', () => {
      const result = calc.calcolaStipendioNetto({
        ...baseInput,
        ral: 16_243,
        tipoContratto: 'borsaDiStudio',
      });
      expect(result.tfr).toBeNull();
    });
  });
});
