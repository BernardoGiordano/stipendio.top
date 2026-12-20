import { TestBed } from '@angular/core/testing';
import {
  createDefaultFormModel,
  createDefaultTrasferta,
  toInputCalcoloStipendio,
} from '../components/form-container/form-group';
import { FormStateShare } from './form-state-share';

describe('FormStateShare', () => {
  const merge = (rimborsiTrasferta: Record<string, unknown>) =>
    TestBed.inject(FormStateShare).mergeWithDefaults({ rimborsiTrasferta }).rimborsiTrasferta;

  it('converts the days of an old link to trip rows, without the old fields', () => {
    const rimborsi = merge({
      modalitaRimborso: 'forfettario',
      giorniTrasfertaItalia: 10,
      giorniTrasfertaEstero: 5,
    });

    expect(rimborsi.trasferte).toEqual([
      { ...createDefaultTrasferta(), destinazione: 'italia', giorni: 10 },
      { ...createDefaultTrasferta(), destinazione: 'estero', giorni: 5 },
    ]);
    expect(rimborsi).not.toHaveProperty('giorniTrasfertaItalia');
  });

  it('derives the reduction of an old mixed link from its amounts', () => {
    const giorni = { modalitaRimborso: 'misto', giorniTrasfertaItalia: 10 };

    expect(merge(giorni).trasferte[0].vittoAlloggioACarico).toBe('nessuno');
    expect(merge({ ...giorni, rimborsoVitto: 500 }).trasferte[0].vittoAlloggioACarico).toBe('uno');
    expect(
      merge({ ...giorni, rimborsoVitto: 500, rimborsoAlloggio: 300 }).trasferte[0]
        .vittoAlloggioACarico,
    ).toBe('entrambi');
  });

  it('keeps the trip rows of a new link', () => {
    const trasferte = [
      {
        destinazione: 'estero',
        giorni: 3,
        indennitaGiornaliera: 90,
        vittoAlloggioACarico: 'entrambi',
      },
    ];

    expect(merge({ modalitaRimborso: 'misto', trasferte }).trasferte).toEqual(trasferte);
  });

  it('restores an empty allowance as NaN, so it stays a number field', () => {
    const trasferte = [{ giorni: 3, indennitaGiornaliera: null }];

    expect(merge({ trasferte }).trasferte[0].indennitaGiornaliera).toBeNaN();
  });

  it('resets a comune that is no longer in the list, such as an abolished one', () => {
    const merge = (regione: string, comune: string) =>
      TestBed.inject(FormStateShare).mergeWithDefaults({ regione, comune }).comune;

    expect(merge('VE', 'D902')).toBe('DEFAULT');
    expect(merge('VE', 'M436')).toBe('M436');
    expect(merge('VE', 'DEFAULT')).toBe('DEFAULT');
  });

  it('keeps the reason of a fixed-term contract, and reads old links as ordinary', () => {
    const share = TestBed.inject(FormStateShare);
    const model = createDefaultFormModel();
    model.ral = 30_000;
    model.tipoContratto = 'determinato';
    model.opzioniDatore.enabled = true;
    model.opzioniDatore.motivoTempoDeterminato = 'sostituzione';

    const merged = share.mergeWithDefaults(
      share.deserializeFormState(share.serializeFormState(model))!,
    );
    expect(toInputCalcoloStipendio(merged)?.opzioniDatore).toEqual({
      motivoTempoDeterminato: 'sostituzione',
    });

    const oldLink = share.mergeWithDefaults({ opzioniDatore: { rinnoviTempoDeterminato: 1 } });
    expect(oldLink.opzioniDatore.motivoTempoDeterminato).toBe('ordinario');
  });

  it('round-trips a model through serialization', () => {
    const share = TestBed.inject(FormStateShare);
    const model = createDefaultFormModel();
    model.rimborsiTrasferta.trasferte = [
      { ...createDefaultTrasferta(), giorni: 12, indennitaGiornaliera: 60 },
    ];

    const partial = share.deserializeFormState(share.serializeFormState(model));

    expect(share.mergeWithDefaults(partial!).rimborsiTrasferta.trasferte).toEqual(
      model.rimborsiTrasferta.trasferte,
    );
  });
});
