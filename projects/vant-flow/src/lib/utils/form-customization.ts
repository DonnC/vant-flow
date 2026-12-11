import { DocumentColumn, DocumentDefinition, DocumentField, DocumentSection, DocumentStep, VfCustomMarker } from '../models/document.model';
import { allSections as layoutSections, toFieldname, uniqueName } from './document-tree';

/**
 * Where a customization element goes in the original form.
 *
 * Fields: `after` / `before` name a field by fieldname (or id), `column` names a column id.
 * Sections: `after` / `before` name a section id, `step` names a step id.
 * An empty placement appends to the end of the form.
 */
export interface VfPlacement {
  after?: string;
  before?: string;
  column?: string;
  step?: string;
}

export interface VfCustomField {
  field: DocumentField;
  placement: VfPlacement;
}

export interface VfCustomSection {
  section: DocumentSection;
  placement: VfPlacement;
}

/** Fields and sections one owner adds on top of a form it does not own. */
export interface VfFormCustomization {
  owner: string;
  label?: string;
  /** Opaque revision of the original form this customization was made against. */
  baseRevision?: string;
  sections?: VfCustomSection[];
  fields: VfCustomField[];
}

export type VfCustomizationConflict =
  | { kind: 'missing-anchor'; owner: string; id: string; anchor: string }
  | { kind: 'duplicate-name'; owner: string; id: string; fieldname: string }
  | { kind: 'duplicate-id'; owner: string; id: string }
  | { kind: 'base-changed'; owner: string; expected: string; actual: string };

export interface VfComposeOptions {
  /** Current revision of the original form; customizations made against another revision are reported. */
  baseRevision?: string;
}

export interface VfComposeResult {
  document: DocumentDefinition;
  conflicts: VfCustomizationConflict[];
}

/** Turns `vf-builder` into customize mode: the original form is locked and only `owner`'s additions are editable. */
export interface VfCustomizeConfig {
  owner: string;
  /** Badge text on this owner's fields, e.g. 'HR'. */
  label?: string;
  /** Prepended to every new fieldname, e.g. 'custom_hr_'. */
  fieldnamePrefix?: string;
  /** Name shown in the customize banner; defaults to the form name. */
  title?: string;
  /**
   * Every owner's customization, in the order they apply; other owners' are shown locked.
   * This owner's entry keeps its place and is replaced by the builder's `[customization]`; without one it applies last.
   */
  customizations?: VfFormCustomization[];
  /** Current revision of the original form, passed to composeForm. */
  baseRevision?: string;
}

export interface VfExtractOptions {
  label?: string;
  baseRevision?: string;
  /**
   * Owners whose customizations apply before this one. Only their elements, the original's and this owner's are
   * used as anchors, because later owners' elements do not exist yet when this one applies. Default: every owner.
   */
  appliedBefore?: string[];
}

/** True when the field or section was added by `owner`'s customization. */
export function vfIsOwnedBy(element: { custom?: VfCustomMarker } | null | undefined, owner: string | null | undefined): boolean {
  return !!owner && element?.custom?.owner === owner;
}

/**
 * Applies customizations, in the order given, on top of a copy of `base`.
 * The original is never changed. Nothing is dropped silently: an element whose anchor is missing is placed at the
 * end of the form, and one whose name or id is taken is skipped; both are reported in `conflicts`.
 */
export function composeForm(
  base: DocumentDefinition,
  customizations: readonly VfFormCustomization[],
  options: VfComposeOptions = {}
): VfComposeResult {
  const document = clone(base);
  const conflicts: VfCustomizationConflict[] = [];
  const ids = collectIds(document);
  const fieldnames = new Set(allFields(document).map(field => field.fieldname));

  for (const customization of customizations ?? []) {
    const owner = customization.owner;
    const marker: VfCustomMarker = customization.label ? { owner, label: customization.label } : { owner };

    if (options.baseRevision && customization.baseRevision && options.baseRevision !== customization.baseRevision) {
      conflicts.push({ kind: 'base-changed', owner, expected: customization.baseRevision, actual: options.baseRevision });
    }

    const pendingFields: VfCustomField[] = [];
    const pendingSections: VfCustomSection[] = [];

    for (const entry of customization.sections ?? []) {
      const section = clone(entry.section);
      const taken = [section.id, ...(section.columns ?? []).map(column => column.id)].find(id => !id || ids.has(id));
      if (taken !== undefined) {
        conflicts.push({ kind: 'duplicate-id', owner, id: taken || section.id });
        continue;
      }
      ids.add(section.id);
      section.columns = (section.columns?.length ? section.columns : [{ id: `${section.id}_column`, fields: [] }]).map(column => {
        ids.add(column.id);
        // Fields shipped inside a section are treated as fields placed in that column.
        for (const field of column.fields ?? []) {
          pendingFields.push({ field, placement: { column: column.id } });
        }
        return { ...column, fields: [] };
      });
      section.custom = marker;
      pendingSections.push({ section, placement: entry.placement ?? {} });
    }

    for (const entry of customization.fields ?? []) {
      pendingFields.push(entry);
    }

    placeAll(pendingSections, entry => insertSection(document, entry), entry => {
      appendSection(document, entry.section);
      conflicts.push({ kind: 'missing-anchor', owner, id: entry.section.id, anchor: anchorOf(entry.placement) });
    });

    const fields: VfCustomField[] = [];
    for (const entry of pendingFields) {
      const field = clone(entry.field);
      if (!field.id || ids.has(field.id)) {
        conflicts.push({ kind: 'duplicate-id', owner, id: field.id });
        continue;
      }
      if (!field.fieldname || fieldnames.has(field.fieldname)) {
        conflicts.push({ kind: 'duplicate-name', owner, id: field.id, fieldname: field.fieldname });
        continue;
      }
      ids.add(field.id);
      fieldnames.add(field.fieldname);
      field.custom = marker;
      fields.push({ field, placement: entry.placement ?? {} });
    }

    placeAll(fields, entry => insertField(document, entry), entry => {
      appendField(document, entry.field, marker);
      conflicts.push({ kind: 'missing-anchor', owner, id: entry.field.id, anchor: anchorOf(entry.placement) });
    });
  }

  return { document, conflicts };
}

/**
 * Reads `owner`'s customization back out of a composed form, for example after editing it in the builder.
 * Each element is anchored to its nearest neighbour so that `composeForm` puts it back in the same place.
 */
export function extractCustomization(
  document: DocumentDefinition,
  owner: string,
  options: VfExtractOptions = {}
): VfFormCustomization {
  const sections: VfCustomSection[] = [];
  const fields: VfCustomField[] = [];
  const earlier = options.appliedBefore ? new Set(options.appliedBefore) : null;
  const anchorable = (element: { custom?: VfCustomMarker }) =>
    !element.custom || element.custom.owner === owner || !earlier || earlier.has(element.custom.owner);

  for (const { container, step } of sectionContainers(document)) {
    container.forEach((section, index) => {
      if (vfIsOwnedBy(section, owner)) {
        const placement = neighbourPlacement(container, index, owner, anchorable, () => (step ? { step: step.id } : {}));
        const { custom, ...plain } = clone(section);
        plain.columns = (plain.columns ?? []).map(column => ({ ...column, fields: [] }));
        sections.push({ section: plain, placement });
      }
      for (const column of section.columns ?? []) {
        column.fields.forEach((field, fieldIndex) => {
          if (!vfIsOwnedBy(field, owner)) return;
          const placement = neighbourPlacement(column.fields, fieldIndex, owner, anchorable, () => ({ column: column.id }), sibling => (sibling as DocumentField).fieldname);
          const { custom, ...plain } = clone(field);
          fields.push({ field: plain, placement });
        });
      }
    });
  }

  const customization: VfFormCustomization = { owner, fields };
  if (options.label) customization.label = options.label;
  if (options.baseRevision) customization.baseRevision = options.baseRevision;
  if (sections.length) customization.sections = sections;
  return customization;
}

/** Removes everything a customization added, leaving the original form and other owners' additions. */
export function stripCustomization(document: DocumentDefinition, owner: string): DocumentDefinition {
  const copy = clone(document);
  for (const { container } of sectionContainers(copy)) {
    for (let index = container.length - 1; index >= 0; index--) {
      const section = container[index];
      section.columns = (section.columns ?? []).map(column => ({
        ...column,
        fields: column.fields.filter(field => !vfIsOwnedBy(field, owner))
      }));
      if (vfIsOwnedBy(section, owner)) {
        container.splice(index, 1);
      }
    }
  }
  return copy;
}

// ── Placement ─────────────────────────────────────────────

/**
 * The nearest anchorable element before, else the nearest anchorable element after that someone else owns,
 * else the fallback. `before` never points at this owner's elements, so anchors never form a cycle.
 */
function neighbourPlacement<T extends { id: string; custom?: VfCustomMarker }>(
  siblings: T[],
  index: number,
  owner: string,
  anchorable: (sibling: T) => boolean,
  fallback: () => VfPlacement,
  key: (sibling: T) => string = sibling => sibling.id
): VfPlacement {
  const previous = siblings.slice(0, index).reverse().find(anchorable);
  if (previous) return { after: key(previous) };
  const next = siblings.slice(index + 1).find(sibling => !vfIsOwnedBy(sibling, owner) && anchorable(sibling));
  return next ? { before: key(next) } : fallback();
}

/** Places entries in passes so that anchors on elements of the same customization resolve in any order. */
function placeAll<T>(pending: T[], place: (entry: T) => boolean, fallback: (entry: T) => void): void {
  let remaining = pending;
  while (remaining.length) {
    const next = remaining.filter(entry => !place(entry));
    if (next.length === remaining.length) {
      next.forEach(fallback);
      return;
    }
    remaining = next;
  }
}

function insertSection(document: DocumentDefinition, entry: VfCustomSection): boolean {
  const { after, before, step } = entry.placement;
  const anchor = after ?? before;
  if (anchor) {
    for (const { container } of sectionContainers(document)) {
      const index = container.findIndex(section => section.id === anchor);
      if (index >= 0) {
        container.splice(after ? index + 1 : index, 0, entry.section);
        return true;
      }
    }
    return false;
  }
  if (step) {
    const target = (document.steps ?? []).find(candidate => candidate.id === step);
    if (!target || !document.is_stepper) return false;
    target.sections = [...(target.sections ?? []), entry.section];
    return true;
  }
  appendSection(document, entry.section);
  return true;
}

function insertField(document: DocumentDefinition, entry: VfCustomField): boolean {
  const { after, before, column } = entry.placement;
  const anchor = after ?? before;
  // Fieldnames are the stable anchor; ids are accepted for hosts that anchor by element id.
  if (anchor && !findField(document, field => field.fieldname === anchor)) {
    const byId = findField(document, field => field.id === anchor);
    if (byId) return insertField(document, { ...entry, placement: { ...entry.placement, [after ? 'after' : 'before']: byId.fieldname } });
  }
  for (const { container } of sectionContainers(document)) {
    for (const section of container) {
      for (const candidate of section.columns ?? []) {
        if (anchor) {
          const index = candidate.fields.findIndex(field => field.fieldname === anchor);
          if (index >= 0) {
            candidate.fields.splice(after ? index + 1 : index, 0, entry.field);
            return true;
          }
        } else if (column && candidate.id === column) {
          candidate.fields.push(entry.field);
          return true;
        }
      }
    }
  }
  if (!anchor && !column) {
    appendField(document, entry.field, entry.field.custom ?? { owner: '' });
    return true;
  }
  return false;
}

function appendSection(document: DocumentDefinition, section: DocumentSection): void {
  if (document.is_stepper) {
    const steps = document.steps ?? (document.steps = []);
    if (!steps.length) steps.push({ id: `${section.id}_step`, title: section.label || 'Step', sections: [] });
    const last = steps[steps.length - 1];
    last.sections = [...(last.sections ?? []), section];
    return;
  }
  document.sections = [...(document.sections ?? []), section];
}

function appendField(document: DocumentDefinition, field: DocumentField, marker: VfCustomMarker): void {
  const containers = sectionContainers(document).filter(({ container }) => container.length);
  const lastContainer = containers[containers.length - 1]?.container;
  let section = lastContainer?.[lastContainer.length - 1];
  if (!section) {
    section = { id: `vf_custom_${marker.owner}`, columns: [{ id: `vf_custom_${marker.owner}_column`, fields: [] }], custom: marker };
    appendSection(document, section);
  }
  if (!section.columns?.length) section.columns = [{ id: `${section.id}_column`, fields: [] }];
  section.columns[section.columns.length - 1].fields.push(field);
}

function anchorOf(placement: VfPlacement): string {
  return placement.after ?? placement.before ?? placement.column ?? placement.step ?? '';
}

// ── Walking the form ──────────────────────────────────────

function sectionContainers(document: DocumentDefinition): { container: DocumentSection[]; step?: DocumentStep }[] {
  if (document.is_stepper) {
    return (document.steps ?? []).map(step => {
      step.sections = step.sections ?? [];
      return { container: step.sections, step };
    });
  }
  document.sections = document.sections ?? [];
  return [{ container: document.sections }];
}

function allSections(document: DocumentDefinition): DocumentSection[] {
  return [...(document.sections ?? []), ...(document.steps ?? []).flatMap(step => step.sections ?? [])];
}

function findField(document: DocumentDefinition, predicate: (field: DocumentField) => boolean): DocumentField | undefined {
  return allFields(document).find(predicate);
}

function allFields(document: DocumentDefinition): DocumentField[] {
  return allSections(document).flatMap(section => (section.columns ?? []).flatMap((column: DocumentColumn) => column.fields ?? []));
}

function collectIds(document: DocumentDefinition): Set<string> {
  const ids = new Set<string>();
  for (const step of document.steps ?? []) ids.add(step.id);
  for (const section of allSections(document)) {
    ids.add(section.id);
    for (const column of section.columns ?? []) {
      ids.add(column.id);
      for (const field of column.fields ?? []) ids.add(field.id);
    }
  }
  return ids;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Composes `base` with every owner's customization, using `customization` as this owner's latest. */
export function composeForOwner(base: DocumentDefinition, config: VfCustomizeConfig, customization?: VfFormCustomization | null) {
  const own: VfFormCustomization = { ...(customization ?? { fields: [] }), owner: config.owner, label: config.label ?? customization?.label };
  const all = config.customizations ?? [];
  const ordered = all.some(entry => entry.owner === config.owner)
    ? all.map(entry => (entry.owner === config.owner ? own : entry))
    : [...all, own];
  return composeForm(base, ordered, { baseRevision: config.baseRevision });
}

/** This owner's customization of `current`. New sections get readable ids and custom field ids become their fieldnames. */
export function ownerCustomization(current: DocumentDefinition, config: VfCustomizeConfig): VfFormCustomization {
  const document = JSON.parse(JSON.stringify(current)) as DocumentDefinition;
  const sectionIds = new Set<string>();
  for (const section of layoutSections(document)) {
    if (vfIsOwnedBy(section, config.owner) && /^id_\d+_/.test(section.id)) {
      section.id = uniqueName(`${config.fieldnamePrefix ?? ''}section_${toFieldname(section.label ?? '') || 'new'}`, sectionIds);
      section.columns = section.columns.map((column, index) => ({ ...column, id: `${section.id}_column_${index + 1}` }));
    }
    sectionIds.add(section.id);
    for (const column of section.columns) {
      for (const field of column.fields) {
        if (vfIsOwnedBy(field, config.owner)) field.id = field.fieldname;
      }
    }
  }
  const owners = (config.customizations ?? []).map(entry => entry.owner);
  const position = owners.indexOf(config.owner);
  const appliedBefore = position < 0 ? owners : owners.slice(0, position);
  return extractCustomization(document, config.owner, { label: config.label, baseRevision: config.baseRevision, appliedBefore });
}
