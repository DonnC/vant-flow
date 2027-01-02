import { InjectionToken } from '@angular/core';

/** How many custom buttons a form's header shows before the rest go under More (default 3; none on a narrow form). */
export const VF_HEADER_BUTTONS = new InjectionToken<number>('VF_HEADER_BUTTONS', { providedIn: 'root', factory: () => 3 });

/** A form narrower than this puts every custom button under More. */
export const VF_NARROW_HEADER = 560;

/** What the header needs of a custom button. */
export interface VfHeaderButton {
  id: string;
  label: string;
  type?: string;
  group?: string;
}

/** A named group: one dropdown in the header, or a heading inside More when it doesn't fit. */
export interface VfButtonGroup<T extends VfHeaderButton> {
  name: string;
  buttons: T[];
}

/** The header's layout: buttons shown as they are, groups as dropdowns, and the rest under More. */
export interface VfHeaderLayout<T extends VfHeaderButton> {
  shown: T[];
  groups: VfButtonGroup<T>[];
  more: VfButtonGroup<T>[];
}

/**
 * Lays out custom buttons in `slots` places. Each group takes one place, as a dropdown. Buttons without a group fill
 * the places left, primary buttons first, then in the order they were added; what doesn't fit goes under More, and
 * groups that don't fit go there under their name. More itself takes no place.
 */
export function headerLayout<T extends VfHeaderButton>(buttons: readonly T[], slots: number): VfHeaderLayout<T> {
  const byGroup = new Map<string, T[]>();
  const loose: T[] = [];
  for (const button of buttons) {
    const group = button.group?.trim();
    if (group) byGroup.set(group, [...(byGroup.get(group) ?? []), button]);
    else loose.push(button);
  }
  const groups = [...byGroup].map(([name, grouped]) => ({ name, buttons: grouped }));
  const places = Math.max(0, slots);
  const shownGroups = groups.slice(0, places);
  const left = places - shownGroups.length;
  const ranked = [...loose].sort((a, b) => Number(b.type === 'primary') - Number(a.type === 'primary'));
  const shown = new Set(ranked.slice(0, left));
  const more: VfButtonGroup<T>[] = [];
  const rest = loose.filter(button => !shown.has(button));
  if (rest.length) more.push({ name: '', buttons: rest });
  more.push(...groups.slice(places));
  return { shown: loose.filter(button => shown.has(button)), groups: shownGroups, more };
}
