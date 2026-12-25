import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { App } from './app';
import { FormContainer } from './components/form-container/form-container';
import {
  createDefaultFiglio,
  createDefaultFormModel,
  RAL_ESEMPIO,
} from './components/form-container/form-group';
import { FormMemory } from './services/form-memory';
import { FormStateShare } from './services/form-state-share';

const KEY = 'form-state';

function render() {
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const app = fixture.componentInstance;

  /** Replaces the fields the way a form edit does, with a new model object */
  const edit = (ral: number) => {
    app.formModel.update((model) => ({ ...model, ral }));
    fixture.detectChanges();
  };

  return { fixture, app, edit };
}

const savedRal = () => TestBed.inject(FormMemory).load()?.ral;
const urlParam = () => new URL(window.location.href).searchParams.get('s');

function openSharedLink(ral: number) {
  const encoded = TestBed.inject(FormStateShare).serializeFormState({
    ...createDefaultFormModel(),
    ral,
  });
  window.history.replaceState({}, '', `/?s=${encoded}`);
}

describe('App form memory', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    // jsdom has no matchMedia, which ThemeMode needs without a saved theme
    localStorage.setItem('theme', 'light');
    window.history.replaceState({}, '', '/');
    // Silences the build stamp App logs on startup
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('restores the saved fields on startup', () => {
    TestBed.inject(FormMemory).save({ ...createDefaultFormModel(), ral: 42000 });

    expect(render().app.formModel().ral).toBe(42000);
  });

  it('falls back to the example RAL when the saved one is empty', () => {
    TestBed.inject(FormMemory).save({ ...createDefaultFormModel(), ral: NaN });

    expect(render().app.formModel().ral).toBe(RAL_ESEMPIO);
  });

  it('uses the annual deduction for a short job and lets the user estimate payroll proration', () => {
    const share = TestBed.inject(FormStateShare);
    const encoded = share.serializeFormState({
      ...createDefaultFormModel(),
      annoFiscale: '2026',
      ral: 4_000,
      giorniLavorati: 90,
      altriRapporti: { redditoImponibile: 3_000, giorniAggiuntivi: 60, aTempoDeterminato: true },
    });
    window.history.replaceState({}, '', `/?s=${encoded}`);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const control = (label: string) =>
      [...page.querySelectorAll('label')].find((element) => element.textContent.trim() === label)!
        .control as HTMLInputElement;

    expect(app.calculationResult()?.detrazioniLavoro.detrazioneEffettiva).toBe(1_380);
    expect(page.querySelector('app-results')?.textContent).toContain(
      'Lavoro dipendente (minimo annuo)',
    );

    const giorni = control('Giorni aggiuntivi');
    giorni.value = '276';
    giorni.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(app.calculationResult()).toBeNull();

    giorni.value = '60';
    giorni.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    control('Ragguaglia il minimo della detrazione come in busta paga').click();
    fixture.detectChanges();
    expect(app.calculationResult()?.detrazioniLavoro.detrazioneEffettiva).toBeCloseTo(803.42, 2);

    const condiviso = share.deserializeFormState(share.serializeFormState(app.formModel()));
    expect(share.mergeWithDefaults(condiviso!)).toMatchObject({
      ragguagliaMinimoDetrazioneLavoro: true,
      altriRapporti: { redditoImponibile: 3_000, giorniAggiuntivi: 60, aTempoDeterminato: true },
    });
  });

  it('edits and shares variable pay with a separate annual breakdown', () => {
    openSharedLink(35_000);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const enter = (label: string, value: string) => {
      const field = [...page.querySelectorAll('label')].find(
        (element) => element.textContent.trim() === label,
      );
      const control = field!.control as HTMLInputElement;
      control.value = value;
      control.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const fisso = app.calculationResult()!;
    expect(app.formModel().retribuzioneVariabile).toBe(0);

    enter('Importo lordo', '5000.50');
    enter('Quota utile al TFR', '5001');
    expect(app.calculationResult()).toBeNull();

    enter('Quota utile al TFR', '1000.25');
    const result = app.calculationResult()!;
    expect(result.retribuzioneVariabile).toMatchObject({ lordo: 5000.5, quotaUtileTfr: 1000.25 });
    expect(result.nettoMensile).toBe(fisso.nettoMensile);
    expect(result.nettoAnnuo).toBeGreaterThan(fisso.nettoAnnuo);
    expect(page.querySelector('app-results')?.textContent).toContain(
      'Effetto netto stimato della retribuzione variabile',
    );

    const share = TestBed.inject(FormStateShare);
    const encoded = share.serializeFormState(app.formModel());
    expect(share.mergeWithDefaults(share.deserializeFormState(encoded)!)).toMatchObject({
      retribuzioneVariabile: 5000.5,
      retribuzioneVariabileUtileTfr: 1000.25,
    });

    enter('Importo lordo', '');
    expect(app.calculationResult()).toEqual(fisso);
  });

  it('restores the maternity fields from a shared link and recalculates when toggled', () => {
    const share = TestBed.inject(FormStateShare);
    const model = createDefaultFormModel();
    model.annoFiscale = '2026';
    model.ral = 30_000;
    model.lavoratriceMadre = {
      enabled: true,
      numeroFigli: 2,
      etaFiglioPiuPiccolo: 9,
      mesiSpettanti: 7,
      altriRedditiLavoro: 0,
    };
    window.history.replaceState({}, '', `/?s=${share.serializeFormState(model)}`);

    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const label = [...page.querySelectorAll('label')].find(
      (element) => element.textContent.trim() === 'Lavoratrici madri',
    );

    expect(app.formModel().lavoratriceMadre).toEqual(model.lavoratriceMadre);
    expect(page.querySelector('app-results')?.textContent).toContain(
      'Bonus mamme (erogato dall’INPS)',
    );

    label!.control!.click();
    fixture.detectChanges();

    expect(app.formModel().lavoratriceMadre.enabled).toBe(false);
    expect(page.querySelector('app-results')?.textContent).not.toContain('Bonus mamme');
  });

  it('edits, validates and shares the substitute-tax components', () => {
    const share = TestBed.inject(FormStateShare);
    const encoded = share.serializeFormState({
      ...createDefaultFormModel(),
      annoFiscale: '2026',
      ral: 30_000,
    });
    window.history.replaceState({}, '', `/?s=${encoded}`);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const toggle = [...page.querySelectorAll('label')].find(
      (label) => label.textContent.trim() === 'Componenti con imposta sostitutiva',
    )!.control!;
    const section = toggle.closest('app-section')!;
    const enter = (label: string, value: string) => {
      const input = [...section.querySelectorAll('label')].find((element) =>
        element.textContent.trim().startsWith(label),
      )!.control as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    toggle.click();
    fixture.detectChanges();
    enter('Incrementi da rinnovi CCNL', '30001');
    expect(app.calculationResult()).toBeNull();
    enter('Incrementi da rinnovi CCNL', '1000');
    enter('Reddito da lavoro dipendente 2025', '0');
    enter('Mance', '1000');
    expect(app.calculationResult()).toBeNull();
    enter('Reddito nel comparto, mance incluse', '31000');

    const result = app.calculationResult()!;
    expect(result.componentiSostitutive).toHaveLength(2);
    expect(result.componentiSostitutive[1].impostaSostitutiva).toBe(50);
    expect(page.querySelector('app-results')?.textContent).toContain('Imposta sostitutiva (5%)');
    const partial = share.deserializeFormState(share.serializeFormState(app.formModel()));
    expect(share.mergeWithDefaults(partial!).componentiSostitutive).toEqual(
      app.formModel().componentiSostitutive,
    );
    expect(share.serializeFormState(createDefaultFormModel())).toBe('');

    toggle.click();
    fixture.detectChanges();
    expect(app.calculationResult()?.componentiSostitutive).toEqual([]);
  });

  it('waives the CCNL and shift substitute taxes separately and keeps the choice in shared links', () => {
    const share = TestBed.inject(FormStateShare);
    const model = createDefaultFormModel();
    model.annoFiscale = '2026';
    model.ral = 30_000;
    model.componentiSostitutive = {
      ...model.componentiSostitutive,
      enabled: true,
      redditoAnnoPrecedente: 30_000,
      incrementiCcnl: 1_000,
      maggiorazioniTurni: 1_000,
    };
    window.history.replaceState({}, '', `/?s=${share.serializeFormState(model)}`);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const control = (label: string) =>
      [...page.querySelectorAll('label')].find((element) => element.textContent.trim() === label)
        ?.control as HTMLInputElement | undefined;
    const rinunciaCcnl = () => control('Rinuncia all’imposta sostitutiva sugli incrementi CCNL');
    const rinunciaTurni = () =>
      control('Rinuncia all’imposta sostitutiva su notturno, festivo e turni');
    const imposte = () =>
      app.calculationResult()!.componentiSostitutive.map((voce) => voce.impostaSostitutiva);

    // A link from before the waivers restores them unchecked
    expect(app.formModel().componentiSostitutive).toMatchObject({
      rinunciaIncrementiCcnl: false,
      rinunciaMaggiorazioniTurni: false,
    });
    expect(rinunciaCcnl()?.checked).toBe(false);
    expect(rinunciaTurni()?.checked).toBe(false);
    const [ccnl, turni] = imposte();
    expect(ccnl).toBeGreaterThan(0);
    expect(turni).toBeGreaterThan(0);

    rinunciaCcnl()!.click();
    fixture.detectChanges();
    expect(imposte()).toEqual([0, turni]);
    expect(page.querySelector('app-results')?.textContent).toContain('Quota a IRPEF ordinaria');

    const partial = share.deserializeFormState(share.serializeFormState(app.formModel()));
    expect(partial?.componentiSostitutive).toMatchObject({ rinunciaIncrementiCcnl: true });
    expect(partial?.componentiSostitutive).not.toHaveProperty('rinunciaMaggiorazioniTurni');
    expect(share.mergeWithDefaults(partial!).componentiSostitutive).toEqual(
      app.formModel().componentiSostitutive,
    );

    rinunciaTurni()!.click();
    rinunciaCcnl()!.click();
    fixture.detectChanges();
    expect(imposte()).toEqual([ccnl, 0]);

    // Above the CCNL threshold only the shift waiver is still a choice
    const reddito = control('Reddito da lavoro dipendente 2025')!;
    reddito.value = '35000';
    reddito.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(rinunciaCcnl()).toBeUndefined();
    expect(rinunciaTurni()?.checked).toBe(true);
  });

  it.each(['shared link', 'saved form'])(
    'restores an old company car from a %s and shares the corrected calculation',
    async (source) => {
      const encoded = btoa(
        JSON.stringify({
          annoFiscale: '2026',
          ral: 25_000,
          fringeBenefit: {
            enabled: true,
            autoAziendaleEnabled: true,
            autoAziendale: { costoKmAci: 0.5, assegnatoPre2025: true, emissioniCO2: 100 },
          },
        }),
      );
      if (source === 'shared link') {
        const params = new URLSearchParams({ s: encoded });
        window.history.replaceState({}, '', `/?${params}`);
      } else {
        sessionStorage.setItem(KEY, `v1:${encoded}`);
      }

      const { fixture, app } = render();
      await fixture.whenStable();
      const page: HTMLElement = fixture.nativeElement;
      const control = (label: string) =>
        [...page.querySelectorAll('label')].find((element) => element.textContent.trim() === label)!
          .control as HTMLInputElement | HTMLSelectElement;
      const enter = (label: string, value: string) => {
        const input = control(label);
        input.value = value;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      };

      expect(control('Assegnazione in uso promiscuo').value).toBe('daLuglio2020Al2024');
      expect(control('Anno prima immatricolazione').value).toBe('');
      expect(app.calculationResult()?.fringeBenefit.autoAziendale?.valore).toBe(2_250);

      enter('Anno prima immatricolazione', '2025');
      expect(app.calculationResult()).toBeNull();
      enter('Anno prima immatricolazione', '2020');
      expect(app.calculationResult()?.fringeBenefit.autoAziendale?.valore).toBe(3_375);
      control('Accessori o allestimenti fuori tabella ACI').click();
      fixture.detectChanges();

      expect(app.calculationResult()?.fringeBenefit.autoAziendale?.valore).toBeCloseTo(3_543.75);
      expect(page.querySelector('app-results')?.textContent).toContain(
        'maggiorazione per anzianità',
      );
      expect(page.querySelector('app-results')?.textContent).toContain(
        'maggiorazione per accessori',
      );

      enter('Assegnazione in uso promiscuo', 'nel2025ConOrdineEntro2024');
      enter('Anno prima immatricolazione', '2025');
      enter('Emissioni CO₂', '');
      expect(app.calculationResult()).toBeNull();
      enter('Emissioni CO₂', '0');
      expect(app.calculationResult()?.fringeBenefit.autoAziendale?.valore).toBeCloseTo(1_968.75);

      const share = TestBed.inject(FormStateShare);
      const partial = share.deserializeFormState(share.serializeFormState(app.formModel()));
      expect(partial?.fringeBenefit?.autoAziendale).toEqual({
        costoKmAci: 0.5,
        assegnazione: 'nel2025ConOrdineEntro2024',
        annoPrimaImmatricolazione: 2025,
        emissioniCO2: 0,
        accessoriNonInclusi: true,
      });
      expect(share.mergeWithDefaults(partial!).fringeBenefit).toEqual(
        app.formModel().fringeBenefit,
      );
    },
  );

  it('applies cedolare secca from the form and includes it in shared links', () => {
    const { fixture, app } = render();
    app.formModel.update((model) => ({ ...model, annoFiscale: '2026', ral: 30_000 / 0.9081 }));
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    [...page.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Altri redditi e detrazioni')!
      .click();
    fixture.detectChanges();
    const cedolare = [...page.querySelectorAll('label')].find(
      (label) => label.textContent.trim() === 'Redditi da cedolare secca',
    )!.control as HTMLInputElement;

    const irpef = app.calculationResult()!.irpef;
    cedolare.value = '-1';
    cedolare.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(app.calculationResult()).toBeNull();

    cedolare.value = '20000';
    cedolare.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const result = app.calculationResult()!;
    expect(result.detrazioniLavoro.detrazioneEffettiva).toBe(0);
    expect(result.cuneoFiscale.detrazioneAggiuntiva).toBe(0);
    expect(result.irpef).toEqual(irpef);
    const share = TestBed.inject(FormStateShare);
    const partial = share.deserializeFormState(share.serializeFormState(app.formModel()));
    expect(partial?.redditiSostitutivi).toEqual({ cedolareSecca: 20_000 });
  });

  it.each([
    { regione: 'VE', ordinaria: 369, ridotta: 270 },
    { regione: 'MA', ordinaria: 417.4, ridotta: 369 },
  ])(
    '$regione: restores a legacy shared dependent and edits the other taxable income',
    ({ regione, ordinaria, ridotta }) => {
      const encoded = btoa(
        JSON.stringify({
          annoFiscale: '2026',
          ral: 30_000 / 0.9081,
          regione,
          figli: [{ eta: 10, disabile: true, percentualeCarico: 50 }],
        }),
      ).replace(/=+$/, '');
      window.history.replaceState({}, '', `/?s=${encoded}`);
      const { fixture, app } = render();
      const page: HTMLElement = fixture.nativeElement;
      const label = [...page.querySelectorAll('label')].find(
        (element) => element.textContent.trim() === 'Imponibile degli altri contribuenti',
      );
      const imponibile = label!.control as HTMLInputElement;
      const addizionale = () => app.calculationResult()?.addizionali.addizionaleRegionale;
      const enter = (value: string) => {
        imponibile.value = value;
        imponibile.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      };

      expect(imponibile.value).toBe('');
      expect(addizionale()).toBeCloseTo(ordinaria, 6);
      enter('20000');
      expect(app.formModel().figli[0].imponibileAltriDichiaranti).toBe(20_000);
      expect(addizionale()).toBeCloseTo(ridotta, 6);
      enter('30000');
      expect(addizionale()).toBeCloseTo(ordinaria, 6);
      enter('');
      expect(addizionale()).toBeCloseTo(ordinaria, 6);
      enter('0');
      expect(addizionale()).toBeCloseTo(ridotta, 6);

      const share = TestBed.inject(FormStateShare);
      const partial = share.deserializeFormState(share.serializeFormState(app.formModel()));
      expect(share.mergeWithDefaults(partial!).figli[0].imponibileAltriDichiaranti).toBe(0);
    },
  );

  it('applies the Veneto disability rate when the spouse is marked disabled in the form', () => {
    const { fixture, app } = render();
    app.formModel.update((model) => ({
      ...model,
      annoFiscale: '2026',
      ral: 30_000 / 0.9081,
      regione: 'VE',
    }));
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const click = (label: string) => {
      const element = [...page.querySelectorAll('label')].find(
        (element) => element.textContent.trim() === label,
      );
      element!.control!.click();
      fixture.detectChanges();
    };

    click('Coniuge a carico');
    expect(app.calculationResult()?.addizionali.addizionaleRegionale).toBeCloseTo(369, 6);
    click('Coniuge con disabilità (L. 104/92)');
    expect(app.calculationResult()?.addizionali.addizionaleRegionale).toBeCloseTo(270, 6);
    click('A carico anche di altri contribuenti');
    expect(app.calculationResult()?.addizionali.addizionaleRegionale).toBeCloseTo(369, 6);
  });

  it.each([
    { regione: 'PI', comune: 'A113', nome: 'Aisone' },
    { regione: 'LO', comune: 'G108', nome: 'Orio Al Serio' },
  ])('$nome ($comune): selects the comune and applies no municipal surcharge', (caso) => {
    const { fixture, app } = render();
    app.formModel.update((model) => ({
      ...model,
      annoFiscale: '2026',
      ral: 30_000 / 0.9081,
      regione: caso.regione,
    }));
    fixture.detectChanges();
    const form: FormContainer = fixture.debugElement.query(
      By.directive(FormContainer),
    ).componentInstance;

    expect(form.comuniFiltrati()).toContainEqual({ value: caso.comune, label: caso.nome });
    form.onComuneChange(caso.comune);
    fixture.detectChanges();

    const addizionali = app.calculationResult()!.addizionali;
    expect(app.formModel().comune).toBe(caso.comune);
    expect(addizionali.addizionaleComunale).toBe(0);
    expect(addizionali.aliquotaComunale).toBe(0);
    expect(addizionali.addizionaleRegionale).toBeGreaterThan(0);
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('app-results')?.textContent).not.toContain(
      'Aliquota comunale di riferimento',
    );
  });

  it('splits an ancestor deduction by quota and drops it for a family abroad without EU citizenship', () => {
    // Links created before the quota hold no percentage for the ancestor
    const legacy = {
      annoFiscale: '2026',
      ral: 40_000 / 0.9081,
      ascendenti: [{ redditoAnnuo: 0, convivente: true, mesiCarico: 12 }],
    };
    window.history.replaceState({}, '', `/?s=${btoa(JSON.stringify(legacy)).replace(/=+$/, '')}`);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const control = (label: string) =>
      [...page.querySelectorAll('label')].find((element) => element.textContent.trim() === label)
        ?.control as HTMLInputElement | undefined;
    const detrazione = () => app.calculationResult()?.detrazioniFamiliari.detrazioneAscendenti;

    const quota = control('A carico')!;
    expect(quota.valueAsNumber).toBe(100);
    expect(detrazione()).toBeCloseTo(375, 4);

    quota.value = '50';
    quota.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(detrazione()).toBeCloseTo(187.5, 4);

    expect(control('Ho la cittadinanza italiana, di uno Stato UE o SEE')).toBeUndefined();
    control("Residente all'estero")!.click();
    fixture.detectChanges();
    expect(detrazione()).toBeCloseTo(187.5, 4);

    const cittadinanza = control('Ho la cittadinanza italiana, di uno Stato UE o SEE')!;
    expect(cittadinanza.checked).toBe(true);
    cittadinanza.click();
    fixture.detectChanges();
    expect(detrazione()).toBe(0);
    expect(app.calculationInput()).toMatchObject({
      ascendenti: [{ percentualeCarico: 50, residenteEstero: true }],
      cittadinanzaUeSee: false,
    });

    const shared = TestBed.inject(FormStateShare);
    const restored = shared.mergeWithDefaults(
      shared.deserializeFormState(shared.serializeFormState(app.formModel()))!,
    );
    expect(restored.cittadinanzaUeSee).toBe(false);
    expect(restored.ascendenti).toEqual([
      expect.objectContaining({ percentualeCarico: 50, residenteEstero: true }),
    ]);
  });

  it('gives the first child the spouse deduction only without a spouse', () => {
    const { fixture, app } = render();
    app.formModel.update((model) => ({
      ...model,
      annoFiscale: '2026',
      ral: 40_000 / 0.9081,
      figli: [{ ...createDefaultFiglio(), eta: 25 }],
    }));
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const control = (label: string) =>
      [...page.querySelectorAll('label')].find((element) => element.textContent.trim() === label)
        ?.control as HTMLInputElement | undefined;
    const famiglia = () => app.calculationResult()?.detrazioniFamiliari;

    expect(famiglia()?.detrazioneFigli).toBeCloseTo(550, 4);
    control('Primo figlio in mancanza del coniuge')!.click();
    fixture.detectChanges();
    expect(famiglia()?.detrazioneFigli).toBeCloseTo(690, 4);
    expect(app.calculationInput()?.genitoreSolo).toBe(true);

    control('Coniuge a carico')!.click();
    fixture.detectChanges();
    expect(control('Primo figlio in mancanza del coniuge')).toBeUndefined();
    expect(app.calculationInput()?.genitoreSolo).toBeUndefined();
    expect(famiglia()?.detrazioneFigli).toBeCloseTo(550, 4);
    expect(famiglia()?.detrazioneConiuge).toBe(690);
  });

  it.each(['shared link', 'saved form'])(
    'restores substitute-tax income from a legacy %s',
    (source) => {
      const encoded = btoa(
        JSON.stringify({
          annoFiscale: '2026',
          ral: 30_000 / 0.9081,
          altriRedditiSogliaAddizionale: 20_000,
        }),
      ).replace(/=+$/, '');
      if (source === 'shared link') window.history.replaceState({}, '', `/?s=${encoded}`);
      else sessionStorage.setItem(KEY, `v1:${encoded}`);

      const { fixture, app } = render();
      const page: HTMLElement = fixture.nativeElement;
      const importo = [...page.querySelectorAll('label')].find(
        (label) => label.textContent.trim() === 'Redditi a sostitutiva (dato precedente)',
      )!.control as HTMLInputElement;
      expect(importo.valueAsNumber).toBe(20_000);
      expect(app.calculationResult()?.detrazioniLavoro.detrazioneEffettiva).toBe(0);

      importo.value = '0';
      importo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(app.calculationResult()?.cuneoFiscale.detrazioneAggiuntiva).toBe(1_000);
    },
  );

  it('restores legacy impatriati links and shares the selected return regime', async () => {
    const legacy = { ral: 50_000, regimeImpatriati: true, regimeImpatriatiMinorenni: true };
    const params = new URLSearchParams({ s: btoa(JSON.stringify(legacy)) });
    window.history.replaceState({}, '', `/?${params}`);
    const { fixture, app } = render();
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const select = [...page.querySelectorAll('label')].find(
      (label) => label.textContent.trim() === 'Regime per il rientro in Italia',
    )!.control as HTMLSelectElement;
    const minorenni = () =>
      [...page.querySelectorAll('label')].find(
        (label) => label.textContent.trim() === 'Ho almeno un figlio minorenne residente in Italia',
      )?.control as HTMLInputElement | undefined;

    expect(select.value).toBe('nuovo');
    expect(minorenni()?.checked).toBe(true);
    expect(app.calculationResult()?.regimeImpatriati?.percentualeEsenzione).toBe(0.6);

    select.value = 'docentiRicercatori';
    select.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(minorenni()).toBeUndefined();
    expect(app.calculationResult()?.regimeImpatriati).toMatchObject({
      regime: 'docentiRicercatori',
      percentualeEsenzione: 0.9,
      haFigliMinorenni: false,
    });
    expect(page.querySelector('app-results')?.textContent).toContain('Docenti e ricercatori');

    const share = TestBed.inject(FormStateShare);
    const encoded = share.serializeFormState(app.formModel());
    expect(share.mergeWithDefaults(share.deserializeFormState(encoded)!).regimeImpatriati).toBe(
      'docentiRicercatori',
    );
  });

  it('classifies deductible expenses and shows their reductions while preserving a legacy amount', () => {
    const share = TestBed.inject(FormStateShare);
    const legacy = {
      ...createDefaultFormModel(),
      annoFiscale: '2026',
      ral: 230_000,
      altreDetrazioni: 200,
    };
    window.history.replaceState({}, '', `/?s=${share.serializeFormState(legacy)}`);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const clickButton = (label: string) => {
      [...page.querySelectorAll('button')]
        .find((button) => button.textContent.trim() === label)!
        .click();
      fixture.detectChanges();
    };
    const control = (label: string) =>
      [...page.querySelectorAll('label')].find((element) => element.textContent.trim() === label)!
        .control!;
    const results = () => page.querySelector('app-results')?.textContent;

    expect(app.formModel().altreDetrazioni).toBe(200);
    expect(app.formModel().oneriDetraibili).toEqual([]);
    clickButton('Aggiungi spesa detraibile');
    const spesa = control('Spesa ammissibile') as HTMLInputElement;
    spesa.value = '10000';
    spesa.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(results()).toContain('Riduzione per massimale');
    expect(results()).toContain('Riduzione oltre 120.000 €');
    expect(results()).toContain('Riduzione oltre 200.000 €');
    const encoded = share.serializeFormState(app.formModel());
    const restored = share.mergeWithDefaults(share.deserializeFormState(encoded)!);
    expect(restored.oneriDetraibili).toEqual([{ tipo: 'art15', spesa: 10_000, aliquota: 0 }]);
    expect(restored.altreDetrazioni).toBe(200);

    page.querySelector<HTMLButtonElement>('[aria-label="Rimuovi spesa detraibile 1"]')!.click();
    fixture.detectChanges();
    expect(results()).not.toContain('Riduzione per massimale');
  });

  it('applies eligible installments from the form and preserves ordinary deductions from a legacy link', () => {
    const share = TestBed.inject(FormStateShare);
    const legacy = {
      ...createDefaultFormModel(),
      annoFiscale: '2026',
      ral: 20_000 / 0.9081,
      altreDetrazioni: 3_000,
    };
    window.history.replaceState({}, '', `/?s=${share.serializeFormState(legacy)}`);
    const { fixture, app } = render();
    const page: HTMLElement = fixture.nativeElement;
    const editDeduction = (label: string, value: string) => {
      const field = [...page.querySelectorAll('label')].find(
        (element) => element.textContent.trim() === label,
      )!.control as HTMLInputElement;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    expect(app.formModel().rateDetrazioniFinoAl2021).toBe(0);
    expect(app.calculationResult()?.riepilogoDetrazioni.altre).toBe(3_000);
    expect(app.calculationResult()?.trattamentoIntegrativo.importo).toBe(0);

    editDeduction('Detrazioni escluse dai limiti o già calcolate', '500');
    editDeduction('Rate di detrazioni per spese fino al 2021', '2500');

    expect(app.calculationResult()?.riepilogoDetrazioni.altre).toBe(3_000);
    expect(app.calculationResult()?.trattamentoIntegrativo.importo).toBeCloseTo(542.31);
    const encoded = share.serializeFormState(app.formModel());
    expect(share.mergeWithDefaults(share.deserializeFormState(encoded)!)).toMatchObject({
      altreDetrazioni: 500,
      rateDetrazioniFinoAl2021: 2_500,
    });
  });

  describe('with a shared link', () => {
    beforeEach(() => TestBed.inject(FormMemory).save({ ...createDefaultFormModel(), ral: 42000 }));

    it('keeps the saved fields and the URL until the first edit', async () => {
      openSharedLink(60000);
      const { app, edit } = render();

      // Lets the startup timer mark the link as loaded
      await new Promise((resolve) => setTimeout(resolve));

      expect(app.loadedFromUrl()).toBe(true);
      expect(app.formModel().ral).toBe(60000);
      expect(savedRal()).toBe(42000);
      expect(urlParam()).not.toBeNull();

      edit(61000);

      expect(savedRal()).toBe(61000);
      expect(urlParam()).toBeNull();
    });

    it('saves the shared fields when the memory option changes', () => {
      openSharedLink(60000);
      const { app, fixture } = render();

      app.toggleRemember();
      fixture.detectChanges();

      expect(localStorage.getItem(KEY)).not.toBeNull();
      expect(savedRal()).toBe(60000);
      expect(urlParam()).toBeNull();
    });

    it('saves the shared fields again when a reset is undone', () => {
      openSharedLink(60000);
      const { app, fixture } = render();

      app.resetForm();
      fixture.detectChanges();
      app.undoReset();
      fixture.detectChanges();

      expect(app.formModel().ral).toBe(60000);
      expect(savedRal()).toBe(60000);
    });
  });

  describe('reset', () => {
    it('sets the default fields and saves them', () => {
      const { app, fixture, edit } = render();
      edit(50000);

      app.resetForm();
      fixture.detectChanges();

      // Signal forms tag array rows with a symbol, which the serialized fields leave out
      const share = TestBed.inject(FormStateShare);
      expect(share.serializeFormState(app.formModel())).toBe(
        share.serializeFormState({ ...createDefaultFormModel(), ral: RAL_ESEMPIO }),
      );
      expect(savedRal()).toBe(RAL_ESEMPIO);
    });

    it('announces the reset and restores the previous fields on undo', () => {
      const { app, fixture, edit } = render();
      edit(50000);
      app.resetForm();
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      const status = el.querySelector('[role="status"]');
      expect(status?.textContent).toContain('Valori predefiniti ripristinati.');

      status?.querySelector('button')?.click();
      fixture.detectChanges();

      expect(app.formModel().ral).toBe(50000);
      expect(savedRal()).toBe(50000);
      expect(status?.textContent?.trim()).toBe('');
    });

    it('can no longer be undone after an edit', () => {
      const { app, fixture, edit } = render();
      app.resetForm();
      fixture.detectChanges();

      edit(51000);

      expect(app.canUndoReset()).toBe(false);
    });
  });
});

describe('App fiscal years', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('theme', 'light');
    window.history.replaceState({}, '', '/');
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  const forms = [
    { form: 'salary', tipoContratto: 'indeterminato', selector: 'app-form-container' },
    { form: 'scholarship', tipoContratto: 'borsaDiStudio', selector: 'app-form-borsa-container' },
  ] as const;

  /** The "Anno fiscale" select of the visible form, with its error and option texts */
  function yearField(page: HTMLElement, selector: string) {
    const form = page.querySelector(selector)!;
    const label = [...form.querySelectorAll('label')].find((element) =>
      element.textContent.trim().startsWith('Anno fiscale'),
    )!;
    const select = label.control as HTMLSelectElement;
    return {
      select,
      options: [...select.options].map((option) => ({
        value: option.value,
        label: option.textContent.trim(),
        disabled: option.disabled,
      })),
      error: label.closest('app-field')!.querySelector('[role="alert"]')?.textContent.trim(),
    };
  }

  const savedEncoded = (fields: Record<string, unknown>) =>
    btoa(JSON.stringify({ ral: 30_000, ...fields })).replace(/=+$/, '');

  it.each(forms)('offers only the implemented years in the $form form', (form) => {
    TestBed.inject(FormMemory).save({
      ...createDefaultFormModel(),
      ral: 30_000,
      tipoContratto: form.tipoContratto,
    });
    const { fixture, app } = render();

    const field = yearField(fixture.nativeElement, form.selector);
    expect(field.options).toEqual([
      { value: '2026', label: '2026', disabled: false },
      { value: '2027', label: '2027 (provvisorio)', disabled: false },
    ]);
    expect(field.select.value).toBe('2026');
    expect(field.error).toBeUndefined();
    expect(app.calculationResult()?.annoFiscale).toBe(2026);
  });

  it('opens a new form on an implemented year', () => {
    expect(createDefaultFormModel().annoFiscale).toBe('2026');
  });

  it.each(
    forms.flatMap((form) => [
      { ...form, source: 'shared link' },
      { ...form, source: 'saved form' },
    ]),
  )(
    'explains an unsupported year from a $source in the $form form until one is chosen',
    async ({ tipoContratto, selector, source }) => {
      const errors = vi.spyOn(console, 'error');
      const encoded = savedEncoded({ annoFiscale: '2028', tipoContratto });
      if (source === 'shared link') window.history.replaceState({}, '', `/?s=${encoded}`);
      else sessionStorage.setItem(KEY, `v1:${encoded}`);

      const { fixture, app } = render();
      await fixture.whenStable();
      const page: HTMLElement = fixture.nativeElement;
      const results = () =>
        page.querySelector('app-results, app-results-borsa')?.textContent?.replace(/\s+/g, ' ');

      const field = yearField(page, selector);
      expect(app.formModel().annoFiscale).toBe('2028');
      expect(field.options).toEqual([
        { value: '2028', label: '2028 (non supportato)', disabled: true },
        { value: '2026', label: '2026', disabled: false },
        { value: '2027', label: '2027 (provvisorio)', disabled: false },
      ]);
      expect(field.select.value).toBe('2028');
      expect(field.select.getAttribute('aria-invalid')).toBe('true');
      expect(field.error).toBe(
        'Il calcolo per il 2028 non è disponibile. Anni supportati: 2026, 2027.',
      );
      expect(app.calculationResult()).toBeNull();
      expect(results()).toContain("Il calcolo per l'anno fiscale 2028 non è disponibile.");
      expect(results()).toContain('Anni supportati: 2026, 2027.');

      field.select.value = '2026';
      field.select.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(app.formModel().annoFiscale).toBe('2026');
      expect(yearField(page, selector).options).toEqual([
        { value: '2026', label: '2026', disabled: false },
        { value: '2027', label: '2027 (provvisorio)', disabled: false },
      ]);
      expect(yearField(page, selector).error).toBeUndefined();
      expect(app.calculationResult()?.annoFiscale).toBe(2026);
      expect(results()).not.toContain('non è disponibile');
      expect(errors).not.toHaveBeenCalled();
    },
  );

  it('reads a year stored as a number in a hand-written link', () => {
    window.history.replaceState({}, '', `/?s=${savedEncoded({ annoFiscale: 2026 })}`);
    expect(render().app.formModel().annoFiscale).toBe('2026');

    const share = TestBed.inject(FormStateShare);
    expect(share.mergeWithDefaults({ annoFiscale: 2028 as unknown as string }).annoFiscale).toBe(
      '2028',
    );
    expect(share.mergeWithDefaults({ annoFiscale: NaN as unknown as string }).annoFiscale).toBe('');
  });
});
