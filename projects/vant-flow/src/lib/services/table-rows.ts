import { WritableSignal, signal } from '@angular/core';
import { TableColumnDef } from '../models/document.model';
import { applyRowDefaults } from '../utils/field-options';

/** What the table rows need from the form: its values, its table columns, and a way to tell listeners. */
export interface VfTableRowsHost {
  values(): Record<string, any>;
  columns(fieldname: string): TableColumnDef[] | undefined;
  trigger(event: string, data?: unknown): boolean;
  changed(): void;
}

/**
 * Adding, removing and ticking rows of a form's tables, behind `frm.add_row`, `frm.remove_row`, `frm.remove_rows`,
 * `frm.get_selected` and `frm.set_selected`. Ticks are kept by row, so removing another row doesn't move them.
 */
export class VfTableRows {
  private readonly ticks = new Map<string, WritableSignal<ReadonlySet<object>>>();

  constructor(private readonly host: VfTableRowsHost) {}

  add(fieldname: string, row: any = {}) {
    const table = this.host.values()[fieldname] ??= [];
    applyRowDefaults(row, this.host.columns(fieldname) || []);
    row.idx = table.length;
    table.push(row);
    this.host.trigger(`${fieldname}_add`, { row, index: table.length - 1 });
    this.host.trigger(fieldname, table);
    this.host.changed();
  }

  remove(fieldname: string, index: number) {
    const table: object[] | undefined = this.host.values()[fieldname];
    if (!table) return;
    const [row] = table.splice(index, 1);
    if (this.ticked(fieldname).has(row)) this.tick(fieldname, [...this.ticked(fieldname)].filter(item => item !== row));
    this.host.trigger(`${fieldname}_remove`, { row, index });
    this.host.trigger(fieldname, table);
    this.host.changed();
  }

  removeMany(fieldname: string, rows: Array<object | number>) {
    const picked = this.pick(fieldname, rows);
    if (!picked.length) return;
    const table: object[] = this.host.values()[fieldname];
    picked.map(row => table.indexOf(row)).sort((a, b) => b - a).forEach(index => this.remove(fieldname, index));
    this.host.trigger(`${fieldname}_remove_rows`, { rows: picked });
  }

  selected(fieldname?: string): any[] | Record<string, any[]> {
    if (fieldname) return (this.host.values()?.[fieldname] ?? []).filter((row: object) => this.ticked(fieldname).has(row));
    const all: Record<string, any[]> = {};
    for (const name of this.ticks.keys()) {
      const rows = this.selected(name) as any[];
      if (rows.length) all[name] = rows;
    }
    return all;
  }

  tick(fieldname: string, rows: Array<object | number>) {
    this.signal(fieldname).set(new Set(this.pick(fieldname, rows)));
    this.host.trigger(`${fieldname}_select`, { rows: this.selected(fieldname) });
  }

  signal(fieldname: string): WritableSignal<ReadonlySet<object>> {
    let ticked = this.ticks.get(fieldname);
    if (!ticked) this.ticks.set(fieldname, ticked = signal<ReadonlySet<object>>(new Set()));
    return ticked;
  }

  /** Clears every tick, when the form starts over. */
  clear() {
    for (const ticked of this.ticks.values()) ticked.set(new Set());
  }

  private ticked(fieldname: string): ReadonlySet<object> {
    return this.ticks.get(fieldname)?.() ?? new Set();
  }

  /** The rows named by row or index that are still in the table. */
  private pick(fieldname: string, rows: Array<object | number>): object[] {
    const table: object[] = this.host.values()?.[fieldname] ?? [];
    return [...new Set(rows.map(row => typeof row === 'number' ? table[row] : row))].filter(row => row && table.includes(row));
  }
}
