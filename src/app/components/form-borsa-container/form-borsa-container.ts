import { ChangeDetectionStrategy, Component, computed, input, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormField } from '@angular/forms/signals';
import {
  adattaAllAnno,
  opzioniAnnoFiscale,
  parametriModulo,
  StipendioFieldTree,
  StipendioFormModel,
} from '../form-container/form-group';
import { TipoContratto } from '../../../calculator/types';
import { Check, Control, Field } from '../field/field';
import { formatAliquota } from '../../utils/intl';
import { Section } from '../section/section';

@Component({
  selector: 'app-form-borsa-container',
  imports: [FormField, FormsModule, Field, Check, Control, Section],
  templateUrl: './form-borsa-container.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormBorsaContainer {
  readonly stipendioForm = input.required<StipendioFieldTree>();
  readonly formModel = input.required<WritableSignal<StipendioFormModel>>();

  readonly tipiContratto: { value: TipoContratto; label: string }[] = [
    { value: 'indeterminato', label: 'Tempo indeterminato' },
    { value: 'determinato', label: 'Tempo determinato' },
    { value: 'apprendistato', label: 'Apprendistato' },
    { value: 'borsaDiStudio', label: 'Borsa di studio (dottorato, specializzazione)' },
  ];

  readonly anniFiscali = computed(() => opzioniAnnoFiscale(this.formModel()().annoFiscale));
  /** Values and rules of the selected year, for the texts */
  readonly parametri = computed(() => parametriModulo(this.formModel()().annoFiscale));
  readonly aliquota = formatAliquota;

  /** The other form shares the model, with lists that change with the year */
  onAnnoFiscaleChange(): void {
    this.formModel().update(adattaAllAnno);
  }
}
