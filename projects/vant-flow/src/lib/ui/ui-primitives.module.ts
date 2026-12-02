import { Directive, HostBinding, Input, NgModule } from '@angular/core';

// The primitives add Vant's component classes (theme/components.css), so they follow the --vf-* tokens.
const BTN_BASE = 'vf-btn';
const BTN_PRIMARY = 'vf-btn--primary';
const BTN_SECONDARY = '';
const BTN_GHOST = 'vf-btn--ghost';
const BTN_DESTRUCTIVE = 'vf-btn--danger';
const BTN_SM = 'vf-btn--sm';

const INPUT_BASE = 'vf-control';
const TEXTAREA_BASE = 'vf-control';
const SELECT_BASE = 'vf-control';

const LABEL_BASE = 'vf-label';
const SEP_BASE = 'vf-separator';
const BADGE_INDIGO = 'vf-badge';
const SWITCH_BASE = 'vf-switch';
const SWITCH_THUMB_BASE = 'vf-switch__thumb';

@Directive({
  selector: 'button.ui-btn-primary, a.ui-btn-primary',
  standalone: true,
})
export class VfUiBtnPrimaryDirective {
  @HostBinding('class') readonly className = `${BTN_BASE} ${BTN_PRIMARY}`;
}

@Directive({
  selector: 'button.ui-btn-secondary, a.ui-btn-secondary',
  standalone: true,
})
export class VfUiBtnSecondaryDirective {
  @HostBinding('class') readonly className = `${BTN_BASE} ${BTN_SECONDARY}`;
}

@Directive({
  selector: 'button.ui-btn-ghost, a.ui-btn-ghost',
  standalone: true,
})
export class VfUiBtnGhostDirective {
  @HostBinding('class') readonly className = `${BTN_BASE} ${BTN_GHOST}`;
}

@Directive({
  selector: 'button.ui-btn-destructive, a.ui-btn-destructive',
  standalone: true,
})
export class VfUiBtnDestructiveDirective {
  @HostBinding('class') readonly className = `${BTN_BASE} ${BTN_DESTRUCTIVE}`;
}

@Directive({
  selector: 'button.ui-btn-sm, a.ui-btn-sm',
  standalone: true,
})
export class VfUiBtnSmallDirective {
  @HostBinding('class') readonly className = `${BTN_BASE} ${BTN_SM}`;
}

@Directive({
  selector: 'input.ui-input',
  standalone: true,
})
export class VfUiInputDirective {
  @HostBinding('class') readonly className = INPUT_BASE;
}

@Directive({
  selector: 'textarea.ui-textarea',
  standalone: true,
})
export class VfUiTextareaDirective {
  @HostBinding('class') readonly className = TEXTAREA_BASE;
}

@Directive({
  selector: 'select.ui-select',
  standalone: true,
})
export class VfUiSelectDirective {
  @HostBinding('class') readonly className = SELECT_BASE;
}

@Directive({
  selector: 'label.ui-label',
  standalone: true,
})
export class VfUiLabelDirective {
  @HostBinding('class') readonly className = LABEL_BASE;
}

@Directive({
  selector: 'div.ui-sep',
  standalone: true,
})
export class VfUiSeparatorDirective {
  @HostBinding('class') readonly className = SEP_BASE;
}

@Directive({
  selector: 'span.ui-badge-indigo',
  standalone: true,
})
export class VfUiBadgeIndigoDirective {
  @HostBinding('class') readonly className = BADGE_INDIGO;
}

@Directive({
  selector: 'button.ui-switch',
  standalone: true,
})
export class VfUiSwitchDirective {
  @HostBinding('class') readonly className = SWITCH_BASE;
}

@Directive({
  selector: 'span.ui-switch-thumb',
  standalone: true,
})
export class VfUiSwitchThumbDirective {
  @HostBinding('class') readonly className = SWITCH_THUMB_BASE;
}

@Directive({
  selector: 'button[vfButton], a[vfButton]',
  standalone: true,
})
export class VfButtonDirective {
  @Input('vfButton') variant: 'primary' | 'secondary' | 'ghost' | 'destructive' = 'primary';
  @Input() vfButtonSize: 'md' | 'sm' = 'md';

  @HostBinding('class')
  get className() {
    const variantClass = {
      primary: BTN_PRIMARY,
      secondary: BTN_SECONDARY,
      ghost: BTN_GHOST,
      destructive: BTN_DESTRUCTIVE,
    }[this.variant];

    return [BTN_BASE, variantClass, this.vfButtonSize === 'sm' ? BTN_SM : ''].join(' ').trim();
  }
}

@Directive({
  selector: 'input[vfInput]',
  standalone: true,
})
export class VfInputPrimitiveDirective {
  @HostBinding('class') readonly className = INPUT_BASE;
}

@Directive({
  selector: 'textarea[vfTextarea]',
  standalone: true,
})
export class VfTextareaPrimitiveDirective {
  @HostBinding('class') readonly className = TEXTAREA_BASE;
}

@Directive({
  selector: 'select[vfSelect]',
  standalone: true,
})
export class VfSelectPrimitiveDirective {
  @HostBinding('class') readonly className = SELECT_BASE;
}

const VF_UI_DIRECTIVES = [
  VfUiBtnPrimaryDirective,
  VfUiBtnSecondaryDirective,
  VfUiBtnGhostDirective,
  VfUiBtnDestructiveDirective,
  VfUiBtnSmallDirective,
  VfUiInputDirective,
  VfUiTextareaDirective,
  VfUiSelectDirective,
  VfUiLabelDirective,
  VfUiSeparatorDirective,
  VfUiBadgeIndigoDirective,
  VfUiSwitchDirective,
  VfUiSwitchThumbDirective,
  VfButtonDirective,
  VfInputPrimitiveDirective,
  VfTextareaPrimitiveDirective,
  VfSelectPrimitiveDirective,
];

@NgModule({
  imports: VF_UI_DIRECTIVES,
  exports: VF_UI_DIRECTIVES,
})
export class VfUiPrimitivesModule {}

