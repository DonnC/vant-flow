import { highlightRanges } from './components/fields/text-highlights';
import { VF_PLACEHOLDER_HIGHLIGHT, highlightParts, highlightRules } from './text-highlights';

const ticket = { name: 'ticket', label: 'Tickets', pattern: 'T-\\d+', tone: 'warning' as const };
const rules = highlightRules(['placeholder', 'ticket'], [VF_PLACEHOLDER_HIGHLIGHT, ticket]);

describe('text highlights', () => {
  it('splits text by the rules a field names; the earlier rule wins an overlap', () => {
    expect(highlightParts('Hi {{ doc.name }}, see T-12\n{{ T-9 }} {{ ', rules)).toEqual([
      { text: 'Hi ', tone: null }, { text: '{{ doc.name }}', tone: 'primary' }, { text: ', see ', tone: null },
      { text: 'T-12', tone: 'warning' }, { text: '\n', tone: null }, { text: '{{ T-9 }}', tone: 'primary' }, { text: ' {{ ', tone: null }
    ]);
  });

  it('takes a rule written on the field, and skips unknown names and broken patterns', () => {
    expect(highlightRules([{ pattern: '#\\w+', tone: 'danger' }, 'gone', { pattern: '(' }, null], [])).toEqual([{ pattern: /#\w+/g, tone: 'danger' }]);
    expect(highlightRules('placeholder', [VF_PLACEHOLDER_HIGHLIGHT])).toEqual([]);
  });

  it('finds formatted text, also when partly bold, but never across paragraphs', () => {
    const page = document.createElement('div');
    page.innerHTML = '<p>Hi {{ <b>doc</b>.name }}!</p><p>{{ open</p><p>close }}</p><p>T-7</p>';
    expect(highlightRanges(page, rules).map(({ range, tone }) => [String(range), tone])).toEqual([['{{ doc.name }}', 'primary'], ['T-7', 'warning']]);
  });
});
