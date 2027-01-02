import { headerLayout } from './header-buttons';

const button = (label: string, extra: { type?: string; group?: string } = {}) => ({ id: label.toLowerCase(), label, ...extra });

describe('header buttons', () => {
  it('shows every button when they fit', () => {
    const layout = headerLayout([button('A'), button('B')], 3);
    expect(layout.shown.map(b => b.label)).toEqual(['A', 'B']);
    expect(layout.more).toEqual([]);
  });

  it('puts the rest under More, keeping the order they were added', () => {
    const layout = headerLayout(['A', 'B', 'C', 'D', 'E'].map(label => button(label)), 3);
    expect(layout.shown.map(b => b.label)).toEqual(['A', 'B', 'C']);
    expect(layout.more[0].buttons.map(b => b.label)).toEqual(['D', 'E']);
  });

  it('keeps primary buttons out of More first', () => {
    const layout = headerLayout([button('A'), button('B'), button('Approve', { type: 'primary' })], 1);
    expect(layout.shown.map(b => b.label)).toEqual(['Approve']);
    expect(layout.more[0].buttons.map(b => b.label)).toEqual(['A', 'B']);
  });

  it('gives each group one place as a dropdown, and moves groups that do not fit under More by name', () => {
    const layout = headerLayout([button('Print', { group: 'Reports' }), button('A'), button('Export', { group: 'Reports' }),
      button('Send', { group: 'Share' }), button('B')], 2);
    expect(layout.groups.map(g => [g.name, g.buttons.map(b => b.label)])).toEqual([['Reports', ['Print', 'Export']], ['Share', ['Send']]]);
    expect(layout.shown).toEqual([]);
    expect(layout.more.map(g => [g.name, g.buttons.map(b => b.label)])).toEqual([['', ['A', 'B']]]);
    const tight = headerLayout([button('Print', { group: 'Reports' }), button('Send', { group: 'Share' })], 1);
    expect(tight.groups.map(g => g.name)).toEqual(['Reports']);
    expect(tight.more.map(g => g.name)).toEqual(['Share']);
  });
});
