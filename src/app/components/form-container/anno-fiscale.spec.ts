import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { App } from '../../app';
import { FormStateShare } from '../../services/form-state-share';
import { PARAMETRI_2026 } from '../../../calculator/parametri/2026';
import { PARAMETRI_2027 } from '../../../calculator/parametri/2027';
import { PARAMETRI_PER_ANNO } from '../../../calculator/parametri/registro';
import type { ParametriFiscali } from '../../../calculator/parametri/types';
import type { AnnoFiscale } from '../../../calculator/types';
import { FormContainer } from './form-container';
import {
  adattaAllAnno,
  createDefaultFormModel,
  mostraAgevolazioniMadri,
  mostraPrimoImpiego,
  parametriModulo,
  StipendioFormModel,
  toInputCalcoloStipendio,
} from './form-group';

const { A001: _abolito, ...comunali } = PARAMETRI_2026.addizionali.comunali;

/** Invented values, to tell this year apart from 2026 */
const PARAMETRI_FITTIZI: ParametriFiscali = {
  ...PARAMETRI_2026,
  anno: 2028 as AnnoFiscale,
  componentiSostitutive: {},
  lavoratriceMadre: {
    ...PARAMETRI_2026.lavoratriceMadre,
    esoneroTreFigli: false,
    bonusMensile: undefined,
  },
  fondi: {
    ...PARAMETRI_2026.fondi,
    plafondPrevidenza: 6_000,
    contrattuali: PARAMETRI_2026.fondi.contrattuali.filter(({ id }) => id !== 'quas'),
    presetPensione: PARAMETRI_2026.fondi.presetPensione.filter(({ id }) => id !== 'cometa'),
  },
  datore: { ...PARAMETRI_2026.datore, esoneri: [] },
  addizionali: { ...PARAMETRI_2026.addizionali, comunali },
};

describe('Selected fiscal year', () => {
  const registro = PARAMETRI_PER_ANNO as ParametriFiscali[];

  beforeEach(() => {
    registro.push(PARAMETRI_FITTIZI);
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('theme', 'light');
    window.history.replaceState({}, '', '/');
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    registro.pop();
    vi.restoreAllMocks();
  });

  const model2026 = () => {
    const model = createDefaultFormModel();
    return {
      ...model,
      ral: 30_000,
      annoFiscale: '2026',
      regione: 'VE',
      comune: 'A001',
      quas: true,
      fondoPensioneIntegrativo: {
        ...model.fondoPensioneIntegrativo,
        enabled: true,
        fondo: 'cometa' as const,
        contributoLavoratore: 1.2,
      },
      opzioniDatore: { ...model.opzioniDatore, enabled: true, esonero: 'giovani' as const },
    };
  };

  it('takes lists, limits and texts from the selected year', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.formModel.set(model2026());
    fixture.detectChanges();
    const form: FormContainer = fixture.debugElement.query(
      By.directive(FormContainer),
    ).componentInstance;
    const testo = () => (fixture.nativeElement as HTMLElement).textContent;
    const stato = () => ({
      comune: form.comuniFiltrati().some(({ value }) => value === 'A001'),
      quas: form.gruppiFondi().some(({ fondi }) => fondi.some(({ id }) => id === 'quas')),
      cometa: form.presetFondiPensione().some(({ value }) => value === 'cometa'),
      giovani: form.esoneri().some(({ value }) => value === 'giovani'),
      plafond: form.trattamentiFondo().find(({ value }) => value === 'previdenzaComplementare')!
        .label,
    });

    expect(stato()).toEqual({
      comune: true,
      quas: true,
      cometa: true,
      giovani: true,
      plafond: 'Previdenza complementare (plafond 5.300 €)',
    });
    expect(testo()).toContain('Legge di bilancio 2026');

    const select = [...(fixture.nativeElement as HTMLElement).querySelectorAll('label')].find(
      (label) => label.textContent.trim().startsWith('Anno fiscale'),
    )!.control as HTMLSelectElement;
    app.formModel.update((model) => ({ ...model, annoFiscale: '2028' }));
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(stato()).toEqual({
      comune: false,
      quas: false,
      cometa: false,
      giovani: false,
      plafond: 'Previdenza complementare (plafond 6.000 €)',
    });
    expect(testo()).toContain('Legge di bilancio 2028');
    expect(app.formModel().comune).toBe('DEFAULT');
  });

  it('resets only the choices the year does not offer', () => {
    const model = model2026();
    expect(adattaAllAnno(model)).toEqual(model);

    const adattato = adattaAllAnno({ ...model, annoFiscale: '2028' });
    expect(adattato.comune).toBe('DEFAULT');
    expect(adattato.opzioniDatore.esonero).toBe('nessuno');
    expect(adattato.fondoPensioneIntegrativo).toEqual({
      ...model.fondoPensioneIntegrativo,
      fondo: 'personalizzato',
    });
    expect(adattato.ral).toBe(30_000);
  });

  it('sends the calculator only the funds and rules of the year', () => {
    expect(toInputCalcoloStipendio(model2026())?.quas).toBe(true);
    expect(toInputCalcoloStipendio({ ...model2026(), annoFiscale: '2028' })?.quas).toBeUndefined();
    expect(mostraAgevolazioniMadri('2026')).toBe(true);
    expect(mostraAgevolazioniMadri('2028')).toBe(false);
  });

  it('shows the default year for one that is not supported', () => {
    expect(parametriModulo('2030')).toBe(parametriModulo(createDefaultFormModel().annoFiscale));
  });

  it('stores the year in every link, and opens links without one on 2026', () => {
    const share = TestBed.inject(FormStateShare);
    const link = (annoFiscale: string) =>
      share.deserializeFormState(share.serializeFormState({ ...model2026(), annoFiscale }))!;

    expect(link('2026').annoFiscale).toBe('2026');
    expect(share.mergeWithDefaults(link('2028')).annoFiscale).toBe('2028');
    expect(share.mergeWithDefaults({ ral: 30_000 }).annoFiscale).toBe('2026');
    expect(share.serializeFormState(createDefaultFormModel())).toBe('');
  });
});

describe('Provisional 2027', () => {
  const model2027 = () => ({ ...createDefaultFormModel(), ral: 30_000, annoFiscale: '2027' });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('theme', 'light');
    window.history.replaceState({}, '', '/');
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  function render() {
    const fixture = TestBed.createComponent(App);
    const page: HTMLElement = fixture.nativeElement;
    const app = fixture.componentInstance;
    const campo = (testo: string) =>
      [...page.querySelectorAll('label')].find((label) =>
        label.textContent.trim().startsWith(testo),
      )?.control as HTMLInputElement | undefined;
    const aggiorna = (modifica: Partial<StipendioFormModel>) => {
      app.formModel.update((model) => ({ ...model, ...modifica }));
      fixture.detectChanges();
    };
    fixture.detectChanges();
    return { page, app, campo, aggiorna };
  }

  it.each(['indeterminato', 'borsaDiStudio'] as const)(
    'warns next to the year and in the title with %s',
    (tipoContratto) => {
      const { page, campo, aggiorna } = render();
      expect(page.textContent).not.toContain('Valori provvisori');

      aggiorna({ annoFiscale: '2027', tipoContratto });
      const hint = campo('Anno fiscale')!.getAttribute('aria-describedby')!;
      expect(page.querySelector(`#${hint}`)!.textContent).toBe(PARAMETRI_2027.provvisorio);
      expect(page.textContent.replace(/\s+/g, ' ')).toContain(
        'Legge di bilancio 2027 · valori provvisori',
      );
    },
  );

  it('offers the first stable job exemption only where it applies', () => {
    const { page, app, campo, aggiorna } = render();
    const casella = () => campo('Primo impiego stabile');
    expect(casella()).toBeUndefined();

    aggiorna({ annoFiscale: '2027', ral: 30_000 });
    casella()!.click();
    aggiorna({});
    expect(app.calculationResult()?.primoImpiego?.importoEsente).toBeCloseTo(8_172.9, 2);
    expect(page.querySelector('app-results')!.textContent).toContain('Primo impiego stabile');

    aggiorna({ regimeImpatriati: 'nuovo' });
    expect(casella()).toBeUndefined();
    expect(app.calculationResult()?.primoImpiego).toBeNull();

    aggiorna({ regimeImpatriati: 'nessuno', tipoContratto: 'determinato' });
    expect(casella()).toBeUndefined();
    expect(app.calculationResult()?.primoImpiego).toBeNull();
  });

  it('offers the fringe benefit threshold under 31 only in 2027', () => {
    const { app, campo, aggiorna } = render();
    const { fringeBenefit } = createDefaultFormModel();
    const attivo = { ...fringeBenefit, enabled: true, buoniAcquisto: 1_500 };
    aggiorna({ fringeBenefit: attivo });
    expect(campo('Ho meno di 31 anni')).toBeUndefined();

    aggiorna({ annoFiscale: '2027' });
    expect(app.calculationResult()?.fringeBenefit.valoreImponibile).toBe(1_500);
    campo('Ho meno di 31 anni')!.click();
    expect(app.calculationResult()?.fringeBenefit.valoreImponibile).toBe(0);
  });

  it('drops the 2027 choices from the 2026 input', () => {
    const { opzioniDatore } = createDefaultFormModel();
    const model: StipendioFormModel = {
      ...model2027(),
      under31: true,
      primoImpiegoStabile: true,
      opzioniDatore: { ...opzioniDatore, enabled: true, esonero: 'donneZes' },
    };
    expect(toInputCalcoloStipendio(model)).toMatchObject({
      under31: true,
      primoImpiegoStabile: true,
      opzioniDatore: { esonero: { tipo: 'donneZes' } },
    });

    const nel2026 = adattaAllAnno({ ...model, annoFiscale: '2026' });
    expect(mostraPrimoImpiego(nel2026)).toBe(false);
    expect(nel2026.opzioniDatore.esonero).toBe('nessuno');
    expect(toInputCalcoloStipendio(nel2026)).not.toHaveProperty('under31');
    expect(toInputCalcoloStipendio(nel2026)).not.toHaveProperty('primoImpiegoStabile');
  });

  it('keeps the 2027 choices in a shared link', () => {
    const share = TestBed.inject(FormStateShare);
    const model = { ...model2027(), under31: true, primoImpiegoStabile: true };
    const link = share.deserializeFormState(share.serializeFormState(model))!;
    expect(share.mergeWithDefaults(link)).toEqual(model);
  });
});
