import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { VfField } from '../form-field.component';
import { VfLinkField } from './link-field.component';
import { clearVfLinkCaches, linkResultsCache, linkSelectionCache } from './link-options';

describe('Link caches', () => {
  let fixture: ComponentFixture<VfField>;
  let calls: string[];
  let answer: (rows: any[]) => void;

  const link = () => fixture.debugElement.query(By.directive(VfLinkField)).componentInstance as VfLinkField;
  const settle = () => new Promise(resolve => setTimeout(resolve));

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
    link().onSearchChange('apollo');
    answer([{ id: 'P-1', name: 'Apollo' }]);
    await settle();
    expect(linkResultsCache.size).toBe(1);
    expect(linkSelectionCache.size).toBe(1);

    link().onSearchChange('apollo');
    expect(calls).toEqual(['apollo']); // served from the cache

    clearVfLinkCaches();
    expect(linkResultsCache.size).toBe(0);
    expect(linkSelectionCache.size).toBe(0);
    link().onSearchChange('apollo');
    expect(calls).toEqual(['apollo', 'apollo']);
  });

  it('keeps nothing from a search that finishes after the caches are cleared', async () => {
    link().onSearchChange('apollo');
    clearVfLinkCaches(); // signed out while the search was in flight
    answer([{ id: 'P-1', name: 'Apollo' }]);
    await settle();
    expect(linkResultsCache.size).toBe(0);
    expect(linkSelectionCache.size).toBe(0);
    expect(link().results).toEqual([]);
  });
});
