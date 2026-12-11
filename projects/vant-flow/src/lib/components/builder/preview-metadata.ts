import { signal } from '@angular/core';
import { VfRuntimeMetadata } from '../../models/document.model';
import { VfBuilderState } from '../../services/builder-state.service';

/** Sample `frm.metadata` the builder starts with, so scripts that read host metadata run in preview. */
export const DEFAULT_PREVIEW_METADATA: Record<string, any> = {
  currentUser: { name: 'Alice Manager', role: 'Manager' },
  inspectionMode: 'strict',
  maxTransactionLimit: 5000,
  featureFlags: { clearanceOverride: true }
};

/**
 * The JSON typed into the preview's metadata box. The last valid object stays in use while the text is invalid,
 * and every valid object becomes the builder's runtime metadata (property panels read it too).
 */
export class VfPreviewMetadataDraft {
  value: Record<string, any> = {};
  input = '';
  error: string | null = null;
  readonly expanded = signal(false);

  constructor(private readonly state: VfBuilderState) {}

  apply(metadata: Record<string, any> | null | undefined) {
    this.read(JSON.stringify(metadata ?? DEFAULT_PREVIEW_METADATA, null, 2));
  }

  read(raw: string) {
    this.input = raw;
    try {
      const parsed = raw.trim() ? JSON.parse(raw) : {};
      if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') {
        this.error = 'Runtime metadata must be a JSON object.';
        return;
      }
      this.value = parsed;
      this.state.setRuntimeMetadata(parsed as VfRuntimeMetadata);
      this.error = null;
    } catch {
      this.error = 'Invalid JSON. Preview keeps using the last valid metadata object.';
    }
  }
}
