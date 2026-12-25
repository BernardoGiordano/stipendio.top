import {
  ANNI_FISCALI_SUPPORTATI,
  AnnoFiscaleNonSupportatoError,
  annoFiscalePredefinito,
  calcolaStipendioNetto,
  isAnnoFiscaleSupportato,
} from './calculator';
import { CalcolatoreStipendio } from './impl/stipendio';
import { PARAMETRI_2026 } from './parametri/2026';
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
    expect(ANNI_FISCALI_SUPPORTATI).toEqual([2026]);
    expect(isAnnoFiscaleSupportato(2026)).toBe(true);
  });

  it.each([2025, 2027, 2028, '2026', NaN, undefined])('non considera supportato %s', (anno) => {
    expect(isAnnoFiscaleSupportato(anno)).toBe(false);
  });

  it('usa il calcolatore dell’anno richiesto', () => {
    expect(calcolaStipendioNetto(input)).toEqual(
      new CalcolatoreStipendio(PARAMETRI_2026).calcolaStipendioNetto(input),
    );
  });

  it.each([2025, 2027, 2028])(
    'rifiuta il %i senza ripiegare sui parametri di un altro anno',
    (anno) => {
      const console = vi.spyOn(globalThis.console, 'error');
      const calcolo = () => calcolaStipendioNetto({ ...input, annoFiscale: anno as AnnoFiscale });

      expect(calcolo).toThrow(AnnoFiscaleNonSupportatoError);
      expect(calcolo).toThrow(`Anno fiscale ${anno} non supportato. Anni disponibili: 2026.`);
      expect(console).not.toHaveBeenCalled();
    },
  );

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
});
