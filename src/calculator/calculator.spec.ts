import {
  ANNI_FISCALI_SUPPORTATI,
  AnnoFiscaleNonSupportatoError,
  annoFiscalePredefinito,
  calcolaStipendioNetto,
  isAnnoFiscaleSupportato,
} from './calculator';
import { CalcolatoreStipendio } from './impl/stipendio';
import { PARAMETRI_2026 } from './parametri/2026';
import { PARAMETRI_2027 } from './parametri/2027';
import type { AnnoFiscale, InputCalcoloStipendio } from './types';

const input: InputCalcoloStipendio = {
  ral: 30_000,
  mensilita: 13,
  tipoContratto: 'indeterminato',
  annoFiscale: 2026,
  regione: 'LO',
  comune: 'DEFAULT',
};

describe('Registro dei calcolatori', () => {
  afterEach(() => vi.restoreAllMocks());

  it('copre gli anni dichiarati nel README', () => {
    expect(ANNI_FISCALI_SUPPORTATI).toEqual([2026, 2027]);
    expect(ANNI_FISCALI_SUPPORTATI.every(isAnnoFiscaleSupportato)).toBe(true);
  });

  it.each([2025, 2028, '2026', NaN, undefined])('non considera supportato %s', (anno) => {
    expect(isAnnoFiscaleSupportato(anno)).toBe(false);
  });

  it.each([PARAMETRI_2026, PARAMETRI_2027])(
    'usa il calcolatore dell’anno richiesto ($anno)',
    (parametri) => {
      const richiesta = { ...input, annoFiscale: parametri.anno };
      expect(calcolaStipendioNetto(richiesta)).toEqual(
        new CalcolatoreStipendio(parametri).calcolaStipendioNetto(richiesta),
      );
    },
  );

  it.each([2025, 2028])('rifiuta il %i senza ripiegare sui parametri di un altro anno', (anno) => {
    const console = vi.spyOn(globalThis.console, 'error');
    const calcolo = () => calcolaStipendioNetto({ ...input, annoFiscale: anno as AnnoFiscale });

    expect(calcolo).toThrow(AnnoFiscaleNonSupportatoError);
    expect(calcolo).toThrow(`Anno fiscale ${anno} non supportato. Anni disponibili: 2026, 2027.`);
    expect(console).not.toHaveBeenCalled();
  });

  it('espone l’anno rifiutato nell’errore', () => {
    try {
      calcolaStipendioNetto({ ...input, annoFiscale: 2028 as AnnoFiscale });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(AnnoFiscaleNonSupportatoError);
      expect((error as AnnoFiscaleNonSupportatoError).annoFiscale).toBe(2028);
    }
  });

  it.each([
    [2026, 2026],
    [2027, 2026],
    [2030, 2026],
    [2024, 2026],
  ])('nel %i propone il %i', (annoCorrente, atteso) => {
    expect(annoFiscalePredefinito(annoCorrente)).toBe(atteso);
  });

  it('non propone un anno con valori provvisori', () => {
    expect(PARAMETRI_2027.provvisorio).toBeDefined();
    expect(annoFiscalePredefinito(2027)).toBe(2026);
  });
});
