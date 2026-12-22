import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { VfField } from '../form-field.component';
import { VfLinkField } from './link-field.component';
import { clearVfLinkCaches, LINK_SEARCH_DELAY_MS, linkResultsCache, linkSelectionCache } from './link-options';

describe('Link caches', () => {
  let fixture: ComponentFixture<VfField>;
  let calls: string[];
  let answer: (rows: any[]) => void;

  const link = () => fixture.debugElement.query(By.directive(VfLinkField)).componentInstance as VfLinkField;
  const settle = () => new Promise(resolve => setTimeout(resolve));
  /** Types and waits for the pause after which the search is sent. */
  const type = async (text: string) => { link().onSearchChange(text); await new Promise(resolve => setTimeout(resolve, LINK_SEARCH_DELAY_MS + 20)); };

  beforeEach(async () => {
    clearVfLinkCaches();
    calls = [];
    await TestBed.configureTestingModule({ imports: [VfField, HttpClientTestingModule] }).compileComponents();
    fixture = TestBed.createComponent(VfField);
    fixture.componentInstance.field = {
      id: 'ref', fieldname: 'project', fieldtype: 'Link', label: 'Project', options: 'Project',
      link_config: { data_source: '/projects', mapping: { id: 'id', title: 'name' } }
    };
    fixture.componentInstance.linkDataSource = ({ query }) => {
      calls.push(query);
      return new Promise<any[]>(resolve => answer = resolve);
    };
    fixture.detectChanges();
  });

  afterEach(() => clearVfLinkCaches());

  it('asks the host again after the caches are cleared', async () => {
    await type('apollo');
    answer([{ id: 'P-1', name: 'Apollo' }]);
    await settle();
    expect(linkResultsCache.size).toBe(1);
    expect(linkSelectionCache.size).toBe(1);

    link().onSearchChange('apollo');
    expect(calls).toEqual(['apollo']); // served from the cache

    clearVfLinkCaches();
    expect(linkResultsCache.size).toBe(0);
    expect(linkSelectionCache.size).toBe(0);
    await type('apollo');
    expect(calls).toEqual(['apollo', 'apollo']);
  });

  it('keeps nothing from a search that finishes after the caches are cleared', async () => {
    await type('apollo');
    clearVfLinkCaches(); // signed out while the search was in flight
    answer([{ id: 'P-1', name: 'Apollo' }]);
    await settle();
    expect(linkResultsCache.size).toBe(0);
    expect(linkSelectionCache.size).toBe(0);
    expect(link().results).toEqual([]);
  });

  it('sends one search for a word typed without a pause', async () => {
    for (const text of ['a', 'ap', 'apo', 'apol']) link().onSearchChange(text);
    expect(calls).toEqual([]);
    await type('apollo');
    expect(calls).toEqual(['apollo']);
  });

  it('asks for nothing when an empty field appears, and for the title of a saved value', async () => {
    for (const [value, expected] of [['', []], ['  ', []], ['P-7', ['P-7']]] as const) {
      clearVfLinkCaches();
      calls = [];
      const another = TestBed.createComponent(VfField);
      another.componentInstance.field = fixture.componentInstance.field;
      another.componentInstance.linkDataSource = fixture.componentInstance.linkDataSource;
      another.componentInstance.value = value;
      another.detectChanges();
      await settle();
      expect(calls).toEqual(expected);
    }
  });
});

