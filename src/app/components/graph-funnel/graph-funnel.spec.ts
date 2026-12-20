import { TestBed } from '@angular/core/testing';
import { calcolaStipendioNetto } from '../../../calculator/calculator';
import type { InputCalcoloStipendio, OutputCalcoloStipendio } from '../../../calculator/types';
import { GraphFunnel } from './graph-funnel';

const baseInput: InputCalcoloStipendio = {
  ral: 35_000,
  mensilita: 13,
  tipoContratto: 'indeterminato',
  annoFiscale: 2026,
  regione: 'LO',
  comune: 'F205',
};

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

function layout(result: OutputCalcoloStipendio) {
  const component = TestBed.createComponent(GraphFunnel).componentInstance;
  return component['buildSankeyLayout'](result, 1000, 800);
}

function nodeValue(data: ReturnType<typeof layout>, id: string) {
  return data.nodes.find((n) => n.id === id)?.value ?? 0;
}

function expectBalanced(result: OutputCalcoloStipendio) {
  const data = layout(result);
  const column = new Map(data.nodes.map((n) => [n.id, n.column]));

  for (const node of data.nodes) {
    const incoming = sum(data.links.filter((l) => l.to === node.id).map((l) => l.value));
    const outgoing = sum(data.links.filter((l) => l.from === node.id).map((l) => l.value));
    if (node.column > 0) {
      expect(incoming, `${node.id} in`).toBeCloseTo(node.value, 2);
    }
    // Accantonate and in-natura voci stay in their node
    expect(outgoing, `${node.id} out`).toBeLessThanOrEqual(node.value + 0.005);
  }

  const column1 = sum(data.nodes.filter((n) => n.column === 1).map((n) => n.value));
  const intoColumn2 = sum(data.links.filter((l) => column.get(l.to) === 2).map((l) => l.value));
  const inBusta = result.ripartizione.entrate.filter((v) => v.destinazione === 'netto');

  expect(nodeValue(data, 'pagatore:datore')).toBeCloseTo(result.costoAziendale, 2);
  expect(column1).toBeCloseTo(result.costoAziendale, 2);
  expect(intoColumn2).toBeCloseTo(sum(inBusta.map((v) => v.importo)), 2);
  expect(nodeValue(data, 'netto')).toBeCloseTo(result.nettoAnnuo, 2);
  expect(nodeValue(data, 'totale')).toBeCloseTo(result.totalePercepito, 2);
}

describe('GraphFunnel sankey', () => {
  it('balances with RAL only', () => {
    expectBalanced(calcolaStipendioNetto(baseInput));
  });

  it('balances with a separate variable pay flow', () => {
    const result = calcolaStipendioNetto({ ...baseInput, retribuzioneVariabile: 5_000 });
    const data = layout(result);

    expect(nodeValue(data, 'entrata:retribuzione')).toBe(baseInput.ral);
    expect(nodeValue(data, 'entrata:retribuzioneVariabile')).toBe(5_000);
    expectBalanced(result);
  });

  it('balances when clients pay tips and the employer pays shift premiums', () => {
    const result = calcolaStipendioNetto({
      ...baseInput,
      componentiSostitutive: {
        redditoAnnoPrecedente: 30_000,
        incrementiCcnl: 1_000,
        maggiorazioniTurni: 2_000,
        mance: 1_000,
        redditoCompartoMance: 10_000,
      },
    });
    const data = layout(result);

    expect(nodeValue(data, 'pagatore:clienti')).toBe(1_000);
    expect(nodeValue(data, 'entrata:retribuzione')).toBe(baseInput.ral);
    expect(nodeValue(data, 'entrata:componentiSostitutive')).toBe(2_000);
    expect(nodeValue(data, 'trattenuta:impostaSostitutiva')).toBeCloseTo(320.405);
    expectBalanced(result);
  });

  it('takes the maternity bonus directly from the state to the total received', () => {
    const result = calcolaStipendioNetto({
      ...baseInput,
      lavoratriceMadre: { numeroFigli: 2, etaFiglioPiuPiccolo: 5 },
    });

    expectBalanced(result);
    expect(layout(result).links).toContainEqual(
      expect.objectContaining({ from: 'pagatore:stato', to: 'totale', value: 720 }),
    );
  });

  it('keeps two-line labels apart when several small deductions share a column', () => {
    const result = calcolaStipendioNetto({
      ...baseInput,
      ral: 80_000,
      fondoMarioNegri: true,
      fondoPastore: true,
      cfmt: true,
      fasdac: true,
      fringeBenefit: {
        buoniAcquisto: 1500,
        autoAziendale: {
          costoKmAci: 0.542,
          tipoAlimentazione: 'altro',
          mesiUtilizzo: 12,
          trattenutaDipendente: 500,
        },
      },
    });
    const data = TestBed.createComponent(GraphFunnel).componentInstance['buildSankeyLayout'](
      result,
      672,
      450,
    );
    for (const column of [0, 1, 2, 3]) {
      const centers = data.nodes
        .filter((node) => node.column === column)
        .map((node) => node.y + node.height / 2);
      for (let i = 1; i < centers.length; i++) {
        expect(centers[i] - centers[i - 1]).toBeGreaterThanOrEqual(26);
      }
    }
  });

  it('balances with taxed welfare, exempt fringe and contributo welfare', () => {
    expectBalanced(
      calcolaStipendioNetto({
        ...baseInput,
        fringeBenefit: { buoniAcquisto: 800 },
        benefitNonTassati: { buoniPasto: 2_640, previdenzaComplementare: 1_000 },
      }),
    );
  });

  it('sends taxed vouchers to the total received, not to the netto', () => {
    const result = calcolaStipendioNetto({
      ...baseInput,
      fringeBenefit: { buoniAcquisto: 1_200 },
    });
    expectBalanced(result);
    expect(layout(result).links).toContainEqual(
      expect.objectContaining({ from: 'entrata:fringeBenefit', to: 'totale', value: 1_200 }),
    );
  });

  it('balances with a premio di risultato split between cash, welfare and previdenza', () => {
    expectBalanced(
      calcolaStipendioNetto({
        ...baseInput,
        premioRisultato: {
          importo: 7_000,
          quotaConvertitaWelfare: 4_000,
          quotaConvertitaPrevidenza: 1_500,
          coinvolgimentoParitetico: true,
        },
      }),
    );
    const data = layout(
      calcolaStipendioNetto({ ...baseInput, premioRisultato: { importo: 3_000 } }),
    );
    expect(nodeValue(data, 'entrata:premioRisultato')).toBeCloseTo(3_000, 2);
    expect(nodeValue(data, 'trattenuta:impostaSostitutiva')).toBeGreaterThan(0);
  });

  it('balances with taxed fringe, auto aziendale, rimborsi tassati, fondi and borsa', () => {
    expectBalanced(
      calcolaStipendioNetto({
        ...baseInput,
        ral: 80_000,
        fondoMarioNegri: true,
        fondoPastore: true,
        cfmt: true,
        fasdac: true,
        fondoPensioneIntegrativo: {
          contributoLavoratore: 2,
          ralLavoratore: 80_000,
          contributoDatoreLavoro: 2,
          ralDatoreLavoro: 80_000,
        },
        fringeBenefit: {
          buoniAcquisto: 1_500,
          autoAziendale: {
            costoKmAci: 0.542,
            tipoAlimentazione: 'altro',
            mesiUtilizzo: 12,
            trattenutaDipendente: 500,
            assegnatoPre2025: true,
            emissioniCO2: 127,
          },
        },
        rimborsiTrasferta: {
          modalitaRimborso: 'misto',
          trasferte: [{ destinazione: 'italia', giorni: 10, vittoAlloggioACarico: 'uno' }],
          rimborsoVitto: 500,
          pagamentiTracciabili: false,
        },
        borsaDiStudio: { importoAnnuo: 16_243 },
      }),
    );
  });
});
