import { Component, DoCheck, ElementRef, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { VfIconButton } from '../shared/icon-button.component';
import { VfCameraCapture } from './camera-capture';
import { VF_FIELD_HOST } from './field-host';
import { formatFileSize, isAccepted, isImage, parseFileSize, toAttachments } from './media-state';
import { VfMediaWarning } from './media-warning.component';

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic', '.heif'];

export interface VfAttachLimits {
  accept: string;
  maxSize: number;
  maxSizeText: string;
  maxFiles: number;
}

/** Attach options, `".pdf,.jpg | 5MB | 1"` or JSON with `accept`, `maxSize` or `maxSizeText`, and `maxFiles`. */
export function parseAttachOptions(options: string | undefined): VfAttachLimits {
  const text = options ? String(options) : '';
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      return {
        accept: parsed.accept || '',
        maxSize: parsed.maxSize ?? parseFileSize(parsed.maxSizeText || '5MB'),
        maxSizeText: parsed.maxSizeText || '5MB',
        maxFiles: parsed.maxFiles ?? 1
      };
    } catch { /* Read it as the short form. */ }
  }
  const parts = text.split('|').map(part => part.trim());
  return {
    accept: parts[0] || '',
    maxSize: parseFileSize(parts[1] || '5MB'),
    maxSizeText: parts[1] || '5MB',
    maxFiles: parseInt(parts[2], 10) || 1
  };
}

/** Files dropped, picked or captured, checked against the field's limits and stored through the host. */
@Component({
  selector: 'vf-attach-field',
  standalone: true,
  imports: [CommonModule, VfIconButton, VfMediaWarning],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './attach-field.component.html'
})
export class VfAttachField implements DoCheck {
  readonly host = inject(VF_FIELD_HOST);
  readonly camera = new VfCameraCapture();
  readonly isImage = isImage;
  readonly fileSize = formatFileSize;
  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('cameraInput') cameraInputRef?: ElementRef<HTMLInputElement>;
  dragging = false;

  get config(): VfAttachLimits {
    return parseAttachOptions(this.host.fieldOptions);
  }

  get attachments(): any[] {
    return toAttachments(this.host.value);
  }

  get issue(): string {
    return this.host.media.attachmentIssue(this.host.value);
  }

  get cameraCaptureEnabled(): boolean {
    return !!this.host.field.attach_config?.enable_capture;
  }

  get cameraCaptureMode(): string {
    return this.host.field.attach_config?.capture_mode || 'environment';
  }

  /** The field's accept list when it allows images, otherwise any image. */
  get cameraAccept(): string {
    const accept = this.config.accept?.trim();
    if (!accept) return 'image/*';
    const allowsImages = accept.split(',').map(part => part.trim().toLowerCase())
      .some(part => part.startsWith('image/') || IMAGE_EXTENSIONS.includes(part));
    return allowsImages ? accept : 'image/*';
  }

  get cameraDisabled(): boolean {
    return this.host.disabled || this.camera.checking || this.camera.state === 'unsupported';
  }

  ngDoCheck() {
    this.camera.refresh(this.cameraCaptureEnabled);
  }

  openPicker() {
    if (!this.host.disabled) this.fileInputRef?.nativeElement.click();
  }

  async openCamera(event?: Event) {
    event?.stopPropagation();
    if (this.host.disabled || !this.cameraCaptureEnabled) return;
    const ready = await this.camera.prepare(this.cameraCaptureMode, message => this.host.ctx?.msgprint(message, 'warning'));
    this.host.markForCheck();
    if (ready) this.cameraInputRef?.nativeElement.click();
  }

  onDragOver(event: DragEvent) {
    if (this.host.disabled) return;
    event.preventDefault();
    this.dragging = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.dragging = false;
  }

  onDrop(event: DragEvent) {
    if (this.host.disabled) return;
    event.preventDefault();
    this.dragging = false;
    const files = event.dataTransfer?.files;
    if (files) void this.add(files);
  }

  onFileSelected(event: Event) {
    const files = (event.target as HTMLInputElement).files;
    if (files) void this.add(files);
  }

  async onCameraSelected(event: Event) {
    const files = (event.target as HTMLInputElement).files;
    if (files?.length) {
      this.camera.captured();
      await this.add(files);
    }
    if (this.cameraInputRef) this.cameraInputRef.nativeElement.value = '';
  }

  remove(index: number) {
    if (this.host.disabled) return;
    const current = [...this.attachments];
    current.splice(index, 1);
    this.host.onValueChange(this.config.maxFiles === 1 ? null : current);
  }

  async download(file: any) {
    const url = await this.host.media.resolveUrl(file, 'download');
    if (!url) {
      this.host.media.markUnavailable(file, 'File unavailable');
      return;
    }
    if (window.open(url, '_blank', 'noopener,noreferrer')) return;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = file?.name || 'download';
    link.click();
  }

  private async add(fileList: FileList) {
    const config = this.config;
    const say = (message: string, kind: string) => this.host.ctx?.msgprint(message, kind);
    let current = [...this.attachments];
    for (const file of Array.from(fileList)) {
      if (current.length >= config.maxFiles && config.maxFiles > 1) {
        say(`Maximum ${config.maxFiles} files allowed`, 'warning');
        break;
      }
      if (file.size > config.maxSize) {
        say(`File ${file.name} exceeds max size of ${config.maxSizeText}`, 'error');
        continue;
      }
      if (config.accept && !isAccepted(file, config.accept)) {
        say(`File ${file.name} type is not accepted`, 'error');
        continue;
      }
      const stored = await this.host.media.storeFile(file);
      if (!stored) continue;
      current = config.maxFiles === 1 ? [stored] : [...current, stored];
    }
    this.host.onValueChange(config.maxFiles === 1 ? current[0] : current);
    if (this.fileInputRef) this.fileInputRef.nativeElement.value = '';
  }
}
