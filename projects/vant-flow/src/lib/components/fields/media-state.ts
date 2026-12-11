import { VfStoredMedia } from '../../models/document.model';
import type { VfFieldHost } from './field-host';

/** Attach values as a list, whether the field holds one file or several. */
export function toAttachments(value: any): any[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export function isImage(type: string | undefined): boolean {
  return !!type?.startsWith('image/');
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/** "5MB", "500kb" or "1 GB" in bytes; 5 MB when the text cannot be read. */
export function parseFileSize(size: string): number {
  const units: Record<string, number> = { kb: 1024, mb: 1024 * 1024, gb: 1024 * 1024 * 1024 };
  const match = size.toLowerCase().match(/^(\d+)\s*(kb|mb|gb)$/);
  return match ? parseInt(match[1], 10) * units[match[2]] : 5 * 1024 * 1024;
}

/** Whether a file matches an accept list such as ".pdf,image/*". */
export function isAccepted(file: File, accept: string): boolean {
  const types = accept.split(',').map(t => t.trim().toLowerCase());
  const fileName = file.name.toLowerCase();
  return types.some(t => {
    if (t.startsWith('.')) return fileName.endsWith(t);
    if (t.includes('/*')) return file.type.startsWith(t.replace('/*', ''));
    return file.type === t;
  });
}

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = event => resolve(event.target?.result as string);
    reader.readAsDataURL(file);
  });
}

function directUrl(value: any): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.url || value.downloadUrl || '';
}

/**
 * Preview and download URLs, upload state and per-file problems for one Attach or Signature field. The host's
 * `mediaResolver` turns stored references into URLs; a changed value or resolver starts a new generation, so answers
 * for an older value are ignored.
 */
export class VfMediaState {
  private urls = new Map<any, string>();
  private inflight = new Map<any, Promise<string>>();
  private issues = new Map<any, string>();
  private lastValue: any;
  private lastResolver: unknown;
  /** Changes whenever earlier previews stop applying. */
  generation = 0;
  uploadError = '';
  signatureReady = false;
  processing = false;

  constructor(private readonly host: VfFieldHost) {}

  issue(value: any): string {
    return this.issues.get(value) || '';
  }

  signatureIssue(value: any): string {
    return this.uploadError || this.issue(value);
  }

  attachmentIssue(value: any): string {
    return this.uploadError || toAttachments(value).map(file => this.issue(file)).find(Boolean) || '';
  }

  clearIssue(value: any) {
    this.issues.delete(value);
  }

  markUnavailable(value: any, message: string) {
    if (this.issues.get(value) === message) return;
    this.issues.set(value, message);
    this.urls.delete(value);
    if (this.host.field.fieldtype === 'Signature') this.signatureReady = false;
    this.host.markForCheck();
  }

  /** Called on every check; starts a new generation when the value or resolver changed. */
  sync() {
    const { field, value, mediaResolver } = this.host;
    if (this.lastValue !== value || this.lastResolver !== mediaResolver) {
      this.lastValue = value;
      this.lastResolver = mediaResolver;
      this.restart();
    }
    if (field.fieldtype !== 'Attach') return;
    for (const file of toAttachments(value)) {
      // Let the host resolve opaque metadata instead of interpreting its storage contract here.
      if (!directUrl(file) && (isImage(file?.type) || !file?.fileId)) {
        void this.resolveUrl(file, 'preview');
      } else if (!directUrl(file) && !mediaResolver) {
        this.markUnavailable(file, 'File resolver unavailable');
      }
    }
  }

  /** Forgets every preview, so answers still in flight are ignored. */
  restart() {
    this.generation++;
    this.issues.clear();
    this.urls.clear();
    this.inflight.clear();
    this.signatureReady = false;
  }

  /** A preview URL when one is known; otherwise starts resolving it and returns ''. */
  previewUrl(value: any): string {
    if (!value || this.issue(value)) return '';
    const direct = directUrl(value);
    if (direct) return direct;
    if (this.urls.has(value)) return this.urls.get(value) || '';
    void this.resolveUrl(value, 'preview');
    return '';
  }

  async resolveUrl(value: any, action: 'preview' | 'download'): Promise<string> {
    if (!value) return '';
    const resolver = this.host.mediaResolver;
    const generation = this.generation;
    const failed = !!this.issue(value);
    if (failed && action === 'preview') return '';
    if (failed) {
      this.issues.delete(value);
      this.urls.delete(value);
    }
    const direct = directUrl(value);
    if (direct && !(failed && resolver)) return direct;
    if (!resolver) {
      if (!direct) this.markUnavailable(value, 'File reference unavailable');
      return direct;
    }
    if (this.urls.has(value)) return this.urls.get(value) || '';
    const existing = this.inflight.get(value);
    if (existing) return existing;

    const pending = (async () => {
      try {
        await Promise.resolve();
        if (generation !== this.generation) return '';
        const { field, ctx, formMetadata } = this.host;
        const result = await resolver(value, {
          field,
          fieldname: field.fieldname,
          fieldtype: field.fieldtype === 'Signature' ? 'Signature' : 'Attach',
          currentValue: this.host.value,
          formMetadata: formMetadata ?? ctx?.metadata,
          action,
          frm: ctx!
        });
        const resolved = typeof result === 'string' ? result : directUrl(result);
        if (generation !== this.generation) return '';
        if (resolved) this.urls.set(value, resolved);
        else this.markUnavailable(value, 'File reference unavailable');
        return resolved || '';
      } catch {
        if (generation === this.generation) this.markUnavailable(value, 'File could not be loaded');
        return '';
      } finally {
        if (generation === this.generation) this.inflight.delete(value);
        this.host.markForCheck();
      }
    })();
    this.inflight.set(value, pending);
    return pending;
  }

  /** Stores a file through the host's media handler, or as a data URL without one; null when it failed. */
  async storeFile(file: File): Promise<VfStoredMedia | null> {
    const handler = this.host.mediaHandler;
    if (!handler) {
      return { name: file.name, size: file.size, type: file.type, url: await readFileAsDataURL(file) };
    }
    const result = await this.upload('File upload failed', `Failed to process file ${file.name}`,
      () => handler({ fieldtype: 'Attach', file }, this.handlerContext('Attach')));
    if (!result) return null;
    if (typeof result === 'string') return { name: file.name, size: file.size, type: file.type, url: result };
    return {
      name: result.name || file.name,
      size: result.size ?? file.size,
      type: result.type || file.type,
      url: result.url,
      fileId: result.fileId,
      metadata: result.metadata,
      downloadUrl: result.downloadUrl
    };
  }

  /** Stores a drawn signature through the host's media handler, or returns its data URL without one. */
  async storeSignature(blob: Blob | undefined, dataUrl: string): Promise<unknown> {
    const handler = this.host.mediaHandler;
    if (!handler) return dataUrl;
    const result = await this.upload('Signature upload failed', 'Failed to process signature',
      () => handler({ fieldtype: 'Signature', blob, dataUrl }, this.handlerContext('Signature')));
    if (result) this.signatureReady = true;
    return result;
  }

  private handlerContext(fieldtype: 'Attach' | 'Signature') {
    const { field, ctx, formMetadata, value } = this.host;
    return { field, fieldname: field.fieldname, fieldtype, currentValue: value, formMetadata: formMetadata ?? ctx?.metadata, frm: ctx! };
  }

  private async upload<T>(failure: string, fallbackMessage: string, run: () => T | Promise<T>): Promise<T | null> {
    this.processing = true;
    this.uploadError = '';
    try {
      const result = await run();
      if (!result) throw new Error(fieldUploadMessage(this.host.field.fieldtype));
      return result;
    } catch (error) {
      this.uploadError = failure;
      const message = error instanceof Error ? error.message : fallbackMessage;
      this.host.ctx?.msgprint(message || fallbackMessage, 'error');
      console.error('[VfField] Media handler failed', error);
      return null;
    } finally {
      this.processing = false;
      this.host.markForCheck();
    }
  }
}

function fieldUploadMessage(fieldtype: string): string {
  return fieldtype === 'Signature' ? 'Signature upload did not return a stored file' : 'File upload did not return a stored file';
}
