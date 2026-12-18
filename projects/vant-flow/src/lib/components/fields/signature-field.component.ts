import { AfterViewInit, Component, DoCheck, ElementRef, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { VfIconButton } from '../shared/icon-button.component';
import { VF_FIELD_HOST } from './field-host';
import { VfMediaWarning } from './media-warning.component';

/** A drawing pad. The drawn image is stored through the host's media handler, or kept as a data URL without one. */
@Component({
  selector: 'vf-signature-field',
  standalone: true,
  imports: [VfIconButton, VfMediaWarning],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (host.compact) {
      <div class="flex items-center gap-1.5 py-1 px-2 rounded-sm bg-vf-neutral-50 border border-vf-neutral-200 w-fit cursor-pointer"
           (click)="host.onInputClick($event)">
        @if (issue) {
          <vf-media-warning [message]="issue"></vf-media-warning>
        } @else if (host.value) {
          <div class="w-1.5 h-1.5 rounded-full bg-vf-success-500"></div>
          <span class="text-[10px] font-bold text-vf-neutral-600 uppercase tracking-tighter">Signed</span>
        } @else {
          <div class="w-1.5 h-1.5 rounded-full bg-vf-neutral-300"></div>
          <span class="text-[10px] font-bold text-vf-neutral-400 uppercase tracking-tighter">No Signature</span>
        }
      </div>
    } @else {
      <div class="space-y-2">
        <div class="relative bg-vf-neutral-50 border border-vf-neutral-200 rounded-xl overflow-hidden group/sig">
          <canvas #signatureCanvas
            class="w-full h-40 cursor-crosshair touch-none"
            (mousedown)="start($event)"
            (mousemove)="draw($event)"
            (mouseup)="stop()"
            (mouseleave)="stop()"
            (touchstart)="start($event)"
            (touchmove)="draw($event)"
            (touchend)="stop()"></canvas>

          @if (!host.value && !drawing) {
            <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span class="text-xs text-vf-neutral-400 font-medium">Draw your signature here</span>
            </div>
          }

          @if (!host.shouldShowLabel && issue) {
            <div class="absolute top-2 left-2"><vf-media-warning [message]="issue"></vf-media-warning></div>
          }
          @if (host.value && !drawing && !host.disabled) {
            <div class="absolute top-2 right-2 flex gap-1.5 opacity-0 group-sig:opacity-100 group-hover/sig:opacity-100 transition-opacity">
              <vf-icon-button title="Clear signature" (pressed)="clear()" 
                class="bg-vf-surface shadow-xs border border-vf-neutral-200"
                size="md" tone="danger">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </vf-icon-button>
            </div>
          }
        </div>
        @if (host.value && host.media.signatureReady && !issue) {
          <div class="flex items-center gap-2 px-1">
            <div class="w-2 h-2 rounded-full bg-vf-success-500 animate-pulse"></div>
            <span class="text-[10px] text-vf-success-600 font-bold tracking-tight uppercase">Signature Captured</span>
          </div>
        }
      </div>
    }
  `
})
export class VfSignatureField implements AfterViewInit, DoCheck {
  readonly host = inject(VF_FIELD_HOST);
  @ViewChild('signatureCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;
  drawing = false;
  private pen?: CanvasRenderingContext2D;
  private viewReady = false;
  private renderedGeneration = -1;

  get issue(): string {
    return this.host.media.signatureIssue(this.host.value);
  }

  ngAfterViewInit() {
    this.viewReady = true;
    const canvas = this.canvasRef?.nativeElement;
    if (canvas) {
      this.pen = canvas.getContext('2d') || undefined;
      if (this.pen) {
        this.pen.strokeStyle = '#18181b';
        this.pen.lineWidth = 2.5;
        this.pen.lineCap = 'round';
        this.pen.lineJoin = 'round';
      }
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
    }
    this.renderCurrent();
  }

  /** The shell starts a new media generation when the value changes; draw the new value once per generation. */
  ngDoCheck() {
    if (this.viewReady && this.renderedGeneration !== this.host.media.generation) this.renderCurrent();
  }

  start(event: MouseEvent | TouchEvent) {
    if (this.host.disabled) return;
    this.drawing = true;
    const pos = this.position(event);
    this.pen?.beginPath();
    this.pen?.moveTo(pos.x, pos.y);
    event.preventDefault();
  }

  draw(event: MouseEvent | TouchEvent) {
    if (!this.drawing || !this.pen || this.host.disabled) return;
    const pos = this.position(event);
    this.pen.lineTo(pos.x, pos.y);
    this.pen.stroke();
    event.preventDefault();
  }

  stop() {
    if (!this.drawing) return;
    this.drawing = false;
    void this.save();
  }

  clear() {
    if (this.host.disabled) return;
    const media = this.host.media;
    media.restart();
    media.uploadError = '';
    const canvas = this.canvasRef?.nativeElement;
    if (canvas && this.pen) {
      this.pen.clearRect(0, 0, canvas.width, canvas.height);
      this.host.onValueChange('');
    }
  }

  private async save() {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL();
    const blob = this.host.mediaHandler
      ? await new Promise<Blob | undefined>(resolve => canvas.toBlob(result => resolve(result || undefined), 'image/png'))
      : undefined;
    const stored = await this.host.media.storeSignature(blob, dataUrl);
    if (stored) this.host.onValueChange(stored);
  }

  private renderCurrent() {
    this.renderedGeneration = this.host.media.generation;
    void this.render(this.host.value);
  }

  private async render(value: any) {
    const media = this.host.media;
    const canvas = this.canvasRef?.nativeElement;
    const generation = media.generation;
    media.signatureReady = false;
    if (canvas && this.pen) this.pen.clearRect(0, 0, canvas.width, canvas.height);
    if (!value) return;
    await Promise.resolve();
    if (generation !== media.generation) return;
    const src = await media.resolveUrl(value, 'preview');
    if (!src || generation !== media.generation) return;

    const img = new Image();
    img.onload = () => {
      if (generation !== media.generation) return;
      if (canvas && this.pen) {
        this.pen.clearRect(0, 0, canvas.width, canvas.height);
        this.pen.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      media.signatureReady = true;
      media.clearIssue(value);
      this.host.markForCheck();
    };
    img.onerror = () => {
      if (generation === media.generation) media.markUnavailable(value, 'Signature image unavailable');
    };
    img.src = src;
  }

  private position(event: MouseEvent | TouchEvent) {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const point = event instanceof MouseEvent ? event : event.touches[0];
    return { x: point.clientX - rect.left, y: point.clientY - rect.top };
  }
}
