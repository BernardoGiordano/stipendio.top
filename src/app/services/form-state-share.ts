import { Injectable, signal } from '@angular/core';
import {
  adattaAllAnno,
  AutoAziendaleFormModel,
  createDefaultAscendente,
  createDefaultFiglio,
  createDefaultFondoPersonalizzato,
  createDefaultOnere,
  createDefaultFormModel,
  createDefaultTrasferta,
  RimborsiTrasfertaFormModel,
  StipendioFormModel,
  TrasfertaFormModel,
} from '../components/form-container/form-group';
import { normalizzaRegimeImpatriati } from '../../calculator/regime-impatriati';
import { DestinazioneTrasferta, VittoAlloggioACarico } from '../../calculator/types';

type DeepPartial<T> = T extends object ? { [P in keyof T]?: DeepPartial<T[P]> } : T;

/** The year of links and saved forms that don't store one, from when 2026 was the only year */
const ANNO_SENZA_INDICAZIONE = '2026';

@Injectable({ providedIn: 'root' })
export class FormStateShare {
  readonly linkCopied = signal(false);

  /**
   * Serializes the form model by only including non-default values, plus the year: its
   * default changes over time, and a link must reopen on the year it was made for.
   * Returns a URL-safe base64 encoded string.
   */
  serializeFormState(model: StipendioFormModel): string {
    const defaults = createDefaultFormModel();
    const diff = this.getDiff(model, defaults);

    if (Object.keys(diff).length === 0) {
      return '';
    }

    const json = JSON.stringify({ ...diff, annoFiscale: model.annoFiscale });
    return this.toUrlSafeBase64(json);
  }

  /**
   * Deserializes a URL-safe base64 encoded string back to a partial form model.
   */
  deserializeFormState(encoded: string): DeepPartial<StipendioFormModel> | null {
    if (!encoded) return null;

    try {
      const json = this.fromUrlSafeBase64(encoded);
      // An empty number field is NaN, which JSON stores as null. This applies to every null,
      // so a nullable field added to the model would come back as NaN and needs handling here.
      return JSON.parse(json, (_, value) =>
        value === null ? NaN : value,
      ) as DeepPartial<StipendioFormModel>;
    } catch {
      return null;
    }
  }

  /**
   * Returns the current URL with the form state encoded as the "s" query parameter.
   */
  getShareableUrl(model: StipendioFormModel): string {
    const encoded = this.serializeFormState(model);
    const url = new URL(window.location.href);

    // Remove existing "s" param
    url.searchParams.delete('s');

    if (encoded) {
      url.searchParams.set('s', encoded);
    }

    return url.toString();
  }

  /**
   * Reads the "s" query parameter from the current URL.
   */
  getStateFromUrl(): DeepPartial<StipendioFormModel> | null {
    const url = new URL(window.location.href);
    const encoded = url.searchParams.get('s');

    if (!encoded) return null;

    return this.deserializeFormState(encoded);
  }

  /**
   * Merges a partial form model into the default form model.
   */
  mergeWithDefaults(partial: DeepPartial<StipendioFormModel>): StipendioFormModel {
    const defaults = createDefaultFormModel();
    const model = this.deepMerge(defaults, partial) as StipendioFormModel;
    if (partial.annoFiscale === undefined && Object.keys(partial).length > 0) {
      model.annoFiscale = ANNO_SENZA_INDICAZIONE;
    }
    // Old links and saved forms only recorded the CO₂ flag, without a registration year.
    const { assegnatoPre2025, ...auto } = model.fringeBenefit
      .autoAziendale as AutoAziendaleFormModel & {
      assegnatoPre2025?: boolean;
    };
    if (assegnatoPre2025 && partial.fringeBenefit?.autoAziendale?.assegnazione === undefined) {
      auto.assegnazione = 'daLuglio2020Al2024';
    }
    model.fringeBenefit.autoAziendale = auto;
    // The select holds strings, while a hand-written link may store the year as a number.
    // An unsupported year is kept, so the form can show that it cannot be calculated.
    const anno: unknown = model.annoFiscale;
    if (typeof anno === 'number') {
      // An empty value comes back from JSON as NaN
      model.annoFiscale = Number.isFinite(anno) ? String(anno) : '';
    }
    model.regimeImpatriati = normalizzaRegimeImpatriati(model.regimeImpatriati);
    model.figli = model.figli.map((figlio) => ({ ...createDefaultFiglio(), ...figlio }));
    model.ascendenti = model.ascendenti.map((ascendente) => ({
      ...createDefaultAscendente(),
      ...ascendente,
    }));
    model.fondiPersonalizzati = (model.fondiPersonalizzati ?? []).map((fondo) => ({
      ...createDefaultFondoPersonalizzato(),
      ...fondo,
    }));
    model.oneriDetraibili = model.oneriDetraibili.map((onere) => ({
      ...createDefaultOnere(),
      ...onere,
    }));
    model.rimborsiTrasferta = this.withTrasferte(model.rimborsiTrasferta);
    // The year's lists lose, for example, the comuni abolished by a merger.
    return adattaAllAnno(model);
  }

  /**
   * Copies the shareable URL to clipboard and sets linkCopied signal.
   */
  async copyToClipboard(model: StipendioFormModel): Promise<void> {
    const url = this.getShareableUrl(model);
    await navigator.clipboard.writeText(url);
    this.linkCopied.set(true);

    // Reset after 2 seconds
    setTimeout(() => this.linkCopied.set(false), 2000);
  }

  /**
   * Clears the "s" parameter from the URL without reloading.
   */
  clearUrlState(): void {
    const url = new URL(window.location.href);
    if (url.searchParams.has('s')) {
      url.searchParams.delete('s');
      window.history.replaceState({}, '', url.toString());
    }
  }

  // ==========================================================================
  // Private helpers
  // ==========================================================================

  /**
   * Links created before the trip rows hold the days per destination, and the
   * mixed method derived its reduction from the meal and lodging amounts.
   */
  private withTrasferte(
    rimborsi: RimborsiTrasfertaFormModel & {
      giorniTrasfertaItalia?: number;
      giorniTrasfertaEstero?: number;
    },
  ): RimborsiTrasfertaFormModel {
    const { giorniTrasfertaItalia = 0, giorniTrasfertaEstero = 0, ...model } = rimborsi;
    const vittoAlloggioACarico = this.vittoAlloggioVecchioLink(model);
    const riga = (destinazione: DestinazioneTrasferta, giorni: number): TrasfertaFormModel => ({
      ...createDefaultTrasferta(),
      destinazione,
      giorni,
      vittoAlloggioACarico,
    });

    const vecchie = [
      riga('italia', giorniTrasfertaItalia),
      riga('estero', giorniTrasfertaEstero),
    ].filter((trasferta) => trasferta.giorni > 0);

    return {
      ...model,
      trasferte: vecchie.length
        ? vecchie
        : model.trasferte.map((trasferta) => ({
            ...createDefaultTrasferta(),
            ...trasferta,
            // An empty allowance is NaN, which JSON stores as null
            indennitaGiornaliera: trasferta.indennitaGiornaliera ?? NaN,
          })),
    };
  }

  /** Old mixed links reduced the limit by a third for each of meals and lodging reimbursed */
  private vittoAlloggioVecchioLink(model: RimborsiTrasfertaFormModel): VittoAlloggioACarico {
    if (model.modalitaRimborso !== 'misto') return 'nessuno';
    const vitto = model.rimborsoVitto > 0;
    const alloggio = model.rimborsoAlloggio > 0;
    if (vitto && alloggio) return 'entrambi';
    return vitto || alloggio ? 'uno' : 'nessuno';
  }

  private getDiff(current: unknown, defaults: unknown): Record<string, unknown> {
    if (typeof current !== 'object' || current === null) {
      return current !== defaults ? { value: current } : {};
    }

    if (Array.isArray(current)) {
      const defaultArray = Array.isArray(defaults) ? defaults : [];
      // For arrays, include if different length or different content
      if (
        current.length !== defaultArray.length ||
        JSON.stringify(current) !== JSON.stringify(defaultArray)
      ) {
        return { array: current };
      }
      return {};
    }

    const result: Record<string, unknown> = {};
    const currentObj = current as Record<string, unknown>;
    const defaultObj = (defaults ?? {}) as Record<string, unknown>;

    for (const key of Object.keys(currentObj)) {
      const currentVal = currentObj[key];
      const defaultVal = defaultObj[key];

      if (typeof currentVal === 'object' && currentVal !== null && !Array.isArray(currentVal)) {
        const nestedDiff = this.getDiff(currentVal, defaultVal);
        if (Object.keys(nestedDiff).length > 0) {
          result[key] = nestedDiff;
        }
      } else if (Array.isArray(currentVal)) {
        const defaultArray = Array.isArray(defaultVal) ? defaultVal : [];
        if (
          currentVal.length !== defaultArray.length ||
          JSON.stringify(currentVal) !== JSON.stringify(defaultArray)
        ) {
          result[key] = currentVal;
        }
      } else if (!Object.is(currentVal, defaultVal)) {
        result[key] = currentVal;
      }
    }

    return result;
  }

  private deepMerge(target: unknown, source: unknown): unknown {
    if (typeof source !== 'object' || source === null) {
      return source;
    }

    if (Array.isArray(source)) {
      return source;
    }

    if (typeof target !== 'object' || target === null) {
      return source;
    }

    const result = { ...(target as Record<string, unknown>) };
    const sourceObj = source as Record<string, unknown>;

    for (const key of Object.keys(sourceObj)) {
      const sourceVal = sourceObj[key];
      const targetVal = result[key];

      if (typeof sourceVal === 'object' && sourceVal !== null && !Array.isArray(sourceVal)) {
        result[key] = this.deepMerge(targetVal, sourceVal);
      } else {
        result[key] = sourceVal;
      }
    }

    return result;
  }

  private toUrlSafeBase64(str: string): string {
    // Encode to UTF-8 bytes, then to base64
    const bytes = new TextEncoder().encode(str);
    const binary = Array.from(bytes)
      .map((b) => String.fromCharCode(b))
      .join('');
    const base64 = btoa(binary);

    // Make URL-safe: replace + with -, / with _, remove padding =
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  private fromUrlSafeBase64(str: string): string {
    // Restore standard base64
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');

    // Add padding if needed
    const padding = (4 - (base64.length % 4)) % 4;
    base64 += '='.repeat(padding);

    // Decode from base64 to UTF-8
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
}
