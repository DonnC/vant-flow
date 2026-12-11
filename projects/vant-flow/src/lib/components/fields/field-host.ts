import { InjectionToken } from '@angular/core';
import { DocumentField, VfLinkDataSource, VfLinkRequestObserver, VfMediaHandler, VfMediaResolver, VfSecretHandler } from '../../models/document.model';
import { VfFormContext } from '../../services/form-context';
import { VfMediaState } from './media-state';

/**
 * What a field-type component reads from the `vf-field` around it. The shell resolves label, placeholder, read-only
 * state and options from the field and its runtime overrides once; each field type uses those instead of its own copy.
 */
export interface VfFieldHost {
  readonly field: DocumentField;
  readonly value: any;
  readonly compact: boolean;
  readonly disabled: boolean;
  readonly label: string;
  readonly placeholder: string;
  readonly hasValue: boolean;
  readonly shouldShowLabel: boolean;
  /** The field's options with runtime overrides applied. */
  readonly fieldOptions: string | undefined;
  readonly ctx: VfFormContext | null;
  readonly formMetadata?: any;
  readonly mediaHandler?: VfMediaHandler;
  readonly mediaResolver?: VfMediaResolver;
  readonly linkDataSource?: VfLinkDataSource;
  readonly linkRequestObserver?: VfLinkRequestObserver;
  readonly secretHandler?: VfSecretHandler;
  readonly secretTable?: { fieldname: string; rowIndex: number };
  /** Attach and Signature state, kept by the shell so its label can show their warnings. */
  readonly media: VfMediaState;
  onValueChange(value: any): void;
  onInputClick(event: Event): void;
  markForCheck(): void;
}

export const VF_FIELD_HOST = new InjectionToken<VfFieldHost>('VF_FIELD_HOST');
