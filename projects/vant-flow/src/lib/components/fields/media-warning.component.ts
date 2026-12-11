import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** A small "!" that shows why a file or signature cannot be shown, on hover or focus. */
@Component({
  selector: 'vf-media-warning',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message) {
      <span class="vf-media-warning" tabindex="0" role="img" [attr.aria-label]="message" [attr.title]="message" (click)="$event.stopPropagation()">
        !<span class="vf-media-warning-tooltip" role="tooltip">{{ message }}</span>
      </span>
    }
  `,
  styles: [`
    :host { display: contents; }
    .vf-media-warning { position:relative; display:inline-flex; flex-shrink:0; align-items:center; justify-content:center; width:14px; height:14px; border-radius:50%; background:rgb(var(--vf-warning-50)); color:rgb(var(--vf-warning-700)); border:1px solid rgb(var(--vf-warning-300)); font:bold 10px/1 sans-serif; cursor:help; }
    .vf-media-warning:focus-visible { outline:2px solid rgb(var(--vf-warning-400)); outline-offset:2px; }
    .vf-media-warning-tooltip { display:none; position:absolute; z-index:30; top:calc(100% + 5px); left:0; width:max-content; max-width:220px; padding:5px 8px; border-radius:5px; background:rgb(var(--vf-neutral-800)); color:#fff; font:normal 11px/1.4 sans-serif; white-space:normal; }
    .vf-media-warning:hover .vf-media-warning-tooltip, .vf-media-warning:focus .vf-media-warning-tooltip { display:block; }
  `]
})
export class VfMediaWarning {
  @Input() message = '';
}
