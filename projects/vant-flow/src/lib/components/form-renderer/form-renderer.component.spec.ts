import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { VfRenderer } from './form-renderer.component';
import { VfFormContext } from '../../services/form-context';
import { VfUtilityService } from '../../services/app-utility.service';
import { signal } from '@angular/core';

describe('VfRenderer', () => {
    let component: VfRenderer;
    let fixture: ComponentFixture<VfRenderer>;
    let mockFormContext: MockedObject<VfFormContext>;
    let mockUtils: MockedObject<VfUtilityService>;

    beforeEach(async () => {
        mockFormContext = {
            getFieldSignal: vi.fn().mockName("VfFormContext.getFieldSignal"),
            getSectionSignal: vi.fn().mockName("VfFormContext.getSectionSignal"),
            getStepSignal: vi.fn().mockName("VfFormContext.getStepSignal"),
            set_section_property: vi.fn().mockName("VfFormContext.set_section_property"),
            initialize: vi.fn().mockName("VfFormContext.initialize"),
            useFormData: vi.fn().mockName("VfFormContext.useFormData"),
            execute: vi.fn().mockName("VfFormContext.execute"),
            trigger: vi.fn().mockName("VfFormContext.trigger"),
            triggerChange: vi.fn().mockName("VfFormContext.triggerChange"),
            destroy: vi.fn().mockName("VfFormContext.destroy"),
            set_df_property: vi.fn().mockName("VfFormContext.set_df_property"),
            set_button_property: vi.fn().mockName("VfFormContext.set_button_property"),
            set_validation_handlers: vi.fn().mockName("VfFormContext.set_validation_handlers"),
            begin_validation_hook: vi.fn().mockName("VfFormContext.begin_validation_hook"),
            end_validation_hook: vi.fn().mockName("VfFormContext.end_validation_hook"),
            on: vi.fn().mockName("VfFormContext.on"),
            set_readonly: vi.fn().mockName("VfFormContext.set_readonly"),
            remove_row: vi.fn().mockName("VfFormContext.remove_row"),
            add_row: vi.fn().mockName("VfFormContext.add_row"),
            prompt: vi.fn().mockName("VfFormContext.prompt"),
            print: vi.fn().mockName("VfFormContext.print"),
            prev_step: vi.fn().mockName("VfFormContext.prev_step"),
            next_step: vi.fn().mockName("VfFormContext.next_step"),
            go_to_step: vi.fn().mockName("VfFormContext.go_to_step")
        } as unknown as MockedObject<VfFormContext>;

        (mockFormContext as any).valueUpdateSignal = signal(0);
        (mockFormContext as any).currentStepIndex = signal(0);
        (mockFormContext as any).isReadOnly = signal(false);
        (mockFormContext as any).dynamicIntro = signal(null);
        (mockFormContext as any).customButtons = signal([]);
        (mockFormContext as any).actionsConfig = signal({ submit: { label: 'Submit', visible: true, type: 'primary' } });
        (mockFormContext as any).metadata = undefined;
        (mockFormContext as any).mediaHandler = undefined;

        mockFormContext.getFieldSignal.mockReturnValue(signal(false));
        mockFormContext.getSectionSignal.mockReturnValue(signal(false));
        mockFormContext.getStepSignal.mockReturnValue(signal(false));
        mockFormContext.trigger.mockReturnValue(true);
        mockFormContext.execute.mockImplementation(() => {
        });

        mockUtils = {
            show_alert: vi.fn().mockName("VfUtilityService.show_alert"),
            getDeepValue: vi.fn().mockName("VfUtilityService.getDeepValue"),
            setDeepValue: vi.fn().mockName("VfUtilityService.setDeepValue")
        } as unknown as MockedObject<VfUtilityService>;
        mockUtils.getDeepValue.mockReturnValue(undefined);

        await TestBed.configureTestingModule({
            imports: [VfRenderer],
            providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
        })
            .overrideComponent(VfRenderer, {
                set: {
                    providers: [
                        { provide: VfFormContext, useValue: mockFormContext },
                        { provide: VfUtilityService, useValue: mockUtils }
                    ]
                }
            })
            .compileComponents();

        fixture = TestBed.createComponent(VfRenderer);
        component = fixture.componentInstance;

        // Provide a minimal valid document
        component.document = {
            name: 'Test Form',
            sections: []
        };
    });

    it('prints the page with the browser instead of calling the form again', () => {
        vi.useFakeTimers();
        const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
        component.onPrint();
        vi.advanceTimersByTime(500);
        expect(print).toHaveBeenCalledTimes(1);
        expect(mockFormContext.print).not.toHaveBeenCalled();
        vi.useRealTimers();
        print.mockRestore();
    });

    it('jumps to a visible section within this renderer and omits hidden sections', () => {
        component.document = {
            name: 'Sections', show_section_navigator: true,
            sections: ['overview', 'details', 'private'].map(id => ({ id, label: id, columns: [] }))
        };
        mockFormContext.getSectionSignal.mockImplementation((id, prop) => signal(prop === 'hidden' && id === 'private'));
        fixture.detectChanges();
        const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('vf-section-navigation .anchors a'));
        expect(links.map(link => link.textContent?.trim())).toEqual(['overview', 'details']);
        const section: HTMLElement = fixture.nativeElement.querySelector('#' + component.sectionPrefix + 'details');
        const scroll = vi.spyOn(section, 'scrollIntoView').mockReturnValue(undefined);
        links[1].click();
        expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
        expect(component.activeSectionId).toBe('details');
        component.scrollToSection('private');
        expect(component.activeSectionId).toBe('details');
    });

    it('shows no section picker when disabled or only one visible section remains', () => {
        component.document = { name: 'Sections', sections: [
            { id: 'one', columns: [] }, { id: 'two', columns: [] }
        ] };
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.vf-section-navigator')).toBeNull();
        fixture.componentRef.setInput('showSectionNavigator', true);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.vf-section-navigator')).not.toBeNull();
        mockFormContext.getSectionSignal.mockImplementation((id, prop) => signal(prop === 'hidden' && id === 'two'));
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.vf-section-navigator')).toBeNull();
    });

    it('limits section navigation to the active step', () => {
        component.document = { name: 'Steps', is_stepper: true, show_section_navigator: true, sections: [], steps: [
            { id: 'step1', title: 'First', sections: [{ id: 'a', columns: [] }, { id: 'b', columns: [] }] },
            { id: 'step2', title: 'Second', sections: [{ id: 'c', columns: [] }, { id: 'd', columns: [] }] }
        ] };
        fixture.detectChanges();
        expect(component.visibleSections.map(section => section.id)).toEqual(['a', 'b']);
        (mockFormContext.currentStepIndex as any).set(1);
        fixture.detectChanges();
        const links = fixture.nativeElement.querySelectorAll('.vf-section-navigator .anchors a');
        expect(Array.from(links as NodeListOf<HTMLAnchorElement>).map(link => link.getAttribute('href'))).toEqual(['#' + component.sectionPrefix + 'c', '#' + component.sectionPrefix + 'd']);
    });

    it('should create', () => {
        fixture.detectChanges();
        expect(component).toBeTruthy();
    });

    it('shows the schema version beside the title by default', () => {
        component.document = { ...component.document, version: '2.4.0' };
        fixture.detectChanges();
        const label = fixture.nativeElement.querySelector('[data-vf-version]') as HTMLElement | null;
        expect(label?.textContent?.trim()).toBe('2.4.0');
    });

    it('marks itself compact so the density tokens apply', () => {
        component.density = 'compact';
        fixture.detectChanges();
        expect(fixture.nativeElement.getAttribute('data-vf-density')).toBe('compact');
        fixture.componentRef.setInput('density', 'comfortable');
        fixture.detectChanges();
        expect(fixture.nativeElement.hasAttribute('data-vf-density')).toBe(false);
    });

    it('builds a plain subtitle from module and description without repeating them', () => {
        component.document = { ...component.document, module: 'quality_management', description: 'Batch checks' };
        expect(component.headerSubtitle).toBe('Quality management · Batch checks');
        component.document = { ...component.document, name: 'Invoice', module: 'billing', description: 'billing' };
        expect(component.headerSubtitle).toBe('Billing');
        component.document = { ...component.document, name: 'Task', module: 'task', description: 'Task' };
        expect(component.headerSubtitle).toBe('');
    });

    it('hides the schema version when the host turns it off', () => {
        component.document = { ...component.document, version: '2.4.0' };
        component.showVersion = false;
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[data-vf-version]')).toBeNull();
    });

    it('should initialize FormContext on ngOnInit', () => {
        component.metadata = { currentUser: { role: 'Manager' } };
        fixture.detectChanges();
        expect(mockFormContext.initialize).toHaveBeenCalledWith(component.document, component.formData, component.metadata);
    });

    it('should trigger refresh script on init', () => {
        fixture.detectChanges();
        expect(mockFormContext.execute).toHaveBeenCalledWith(component.document.client_script || '', 'refresh');
        expect(mockFormContext.trigger).toHaveBeenCalledWith('refresh');
    });

    it('executes an injected client script instead of the schema script when provided', () => {
        component.document = {
            name: 'Injected Script Form',
            client_script: "frm.msgprint('schema');",
            sections: []
        };
        component.clientScript = "frm.msgprint('external');";

        fixture.detectChanges();

        expect(mockFormContext.execute).toHaveBeenCalledWith("frm.msgprint('external');", 'refresh');
    });

    it('wires validate handlers into the form context', () => {
        fixture.detectChanges();

        expect(mockFormContext.set_validation_handlers).toHaveBeenCalled();
    });

    it('exposes validate() as a public renderer helper', () => {
        fixture.detectChanges();
        mockFormContext.trigger.mockClear();

        expect(component.validate()).toBe(true);
        expect(mockFormContext.begin_validation_hook).toHaveBeenCalled();
        expect(mockFormContext.trigger).toHaveBeenCalledWith('validate');
        expect(mockFormContext.end_validation_hook).toHaveBeenCalled();
    });

    it('does not execute schema client scripts when runFormScripts is false', () => {
        component.runFormScripts = false;

        fixture.detectChanges();

        expect(mockFormContext.execute).not.toHaveBeenCalled();
        expect(mockFormContext.trigger).toHaveBeenCalledWith('refresh');
    });

    it('should assign mediaHandler to the form context', () => {
        const mediaHandler = vi.fn().mockName('mediaHandler');
        component.mediaHandler = mediaHandler as any;

        fixture.detectChanges();

        expect((mockFormContext as any).mediaHandler).toBe(mediaHandler as any);
    });

    it('should update runtime metadata on input changes after init', () => {
        fixture.detectChanges();

        component.metadata = { featureFlags: { clearanceOverride: true } };
        component.ngOnChanges({
            metadata: {
                currentValue: component.metadata,
                previousValue: undefined,
                firstChange: false,
                isFirstChange: () => false
            }
        });

        expect((mockFormContext as any).metadata).toEqual({ featureFlags: { clearanceOverride: true } });
    });

    it('applies host readonly and hidden field overrides on init', () => {
        component.readonlyFields = ['reviewer_notes', 'approve_step'];
        component.hiddenFields = ['internal_comment'];

        fixture.detectChanges();

        expect(mockFormContext.set_df_property).toHaveBeenCalledWith('reviewer_notes', 'read_only', true);
        expect(mockFormContext.set_df_property).toHaveBeenCalledWith('approve_step', 'read_only', true);
        expect(mockFormContext.set_df_property).toHaveBeenCalledWith('internal_comment', 'hidden', true);
    });

    it('updates host field overrides when renderer inputs change', () => {
        component.readonlyFields = ['reviewer_notes'];
        fixture.detectChanges();
        mockFormContext.set_df_property.mockClear();

        fixture.componentRef.setInput('readonlyFields', ['finance_notes']);
        fixture.componentRef.setInput('hiddenFields', ['internal_comment']);
        component.ngOnChanges({
            readonlyFields: {
                currentValue: component.readonlyFields,
                previousValue: ['reviewer_notes'],
                firstChange: false,
                isFirstChange: () => false
            },
            hiddenFields: {
                currentValue: component.hiddenFields,
                previousValue: [],
                firstChange: false,
                isFirstChange: () => false
            }
        });

        expect(mockFormContext.set_df_property).toHaveBeenCalledWith('reviewer_notes', 'read_only', false);
        expect(mockFormContext.set_df_property).toHaveBeenCalledWith('finance_notes', 'read_only', true);
        expect(mockFormContext.set_df_property).toHaveBeenCalledWith('internal_comment', 'hidden', true);
    });

    it('applies host action button overrides on init and change', () => {
        component.disabledActionButtons = ['submit'];
        component.hiddenActionButtons = ['approve'];
        fixture.detectChanges();

        expect(mockFormContext.set_button_property).toHaveBeenCalledWith('submit', 'disable_on_readonly', true);
        expect(mockFormContext.set_button_property).toHaveBeenCalledWith('approve', 'visible', false);

        mockFormContext.set_button_property.mockClear();
        component.hiddenActionButtons = [];
        component.ngOnChanges({
            hiddenActionButtons: {
                currentValue: [],
                previousValue: ['approve'],
                firstChange: false,
                isFirstChange: () => false
            }
        });

        expect(mockFormContext.set_button_property).toHaveBeenCalledWith('approve', 'visible', true);
    });

    describe('packData() — Data Groups', () => {
        it('should pack fields into nested objects based on data_group', () => {
            component.document = {
                name: 'Test',
                sections: [{
                    id: 's1',
                    columns: [{
                        id: 'c1',
                        fields: [
                            { id: 'f1', fieldtype: 'Data', fieldname: 'first_name', label: 'First', data_group: 'user' },
                            { id: 'f2', fieldtype: 'Data', fieldname: 'age', label: 'Age', data_group: 'user.details' },
                            { id: 'f3', fieldtype: 'Data', fieldname: 'city', label: 'City' }
                        ]
                    }]
                }]
            };
            component.formData = { first_name: 'John', age: 30, city: 'Harare' };

            // Mock setDeepValue to actually set deep paths
            mockUtils.setDeepValue.mockImplementation((obj: any, path: string, val: any) => {
                const parts = path.split('.');
                let cur = obj;
                for (let i = 0; i < parts.length - 1; i++) {
                    cur[parts[i]] = cur[parts[i]] || {};
                    cur = cur[parts[i]];
                }
                cur[parts[parts.length - 1]] = val;
            });

            mockFormContext.trigger.mockReturnValue(true);

            let emitted: any;
            component.formAction.subscribe((d: unknown) => emitted = d);

            component.submit();

            expect(mockUtils.setDeepValue).toHaveBeenCalledWith(expect.any(Object), 'user.first_name', 'John');
            expect(mockUtils.setDeepValue).toHaveBeenCalledWith(expect.any(Object), 'user.details.age', 30);
            expect(mockUtils.setDeepValue).toHaveBeenCalledWith(expect.any(Object), 'city', 'Harare');
            expect(emitted.action).toBe('submit');
            expect(emitted.buttonName).toBe('Submit');
            expect(emitted.data).toEqual({
                user: {
                    first_name: 'John',
                    details: { age: 30 }
                },
                city: 'Harare'
            });
            expect(emitted.frm).toBe(mockFormContext as any);
        });
    });

    describe('formAction output', () => {
        it('emits a custom action event and runs the configured runtime action', async () => {
            component.document = {
                name: 'Custom Action Form',
                sections: [{
                    id: 's1',
                    columns: [{
                        id: 'c1',
                        fields: [
                            { id: 'f1', fieldtype: 'Data', fieldname: 'status', label: 'Status' }
                        ]
                    }]
                }]
            };
            fixture.detectChanges();

            const runtimeAction = vi.fn().mockName('runtimeAction');
            (mockFormContext as any).actionsConfig.set({
                submit: { label: 'Submit', visible: true, type: 'primary' },
                approve: { label: 'Approve', visible: true, runtimeAction }
            });
            mockUtils.setDeepValue.mockImplementation((obj: any, path: string, val: any) => {
                const parts = path.split('.');
                let cur = obj;
                for (let i = 0; i < parts.length - 1; i++) {
                    cur[parts[i]] = cur[parts[i]] || {};
                    cur = cur[parts[i]];
                }
                cur[parts[parts.length - 1]] = val;
            });
            component.formData = { status: 'Pending' };

            let emitted: any;
            component.formAction.subscribe((d: unknown) => emitted = d);

            await component.onAction('approve');

            expect(runtimeAction).toHaveBeenCalledWith(mockFormContext as any, {
                action: 'approve',
                label: 'Approve',
                source: 'custom'
            });
            expect(emitted.action).toBe('approve');
            expect(emitted.buttonName).toBe('Approve');
            expect(emitted.data).toEqual({ status: 'Pending' });
            expect(emitted.rawData).toEqual({ status: 'Pending' });
            expect(emitted.source).toBe('custom');
            expect(emitted.frm).toBe(mockFormContext as any);
        });

        it('does not emit when a custom button callback returns false', async () => {
            fixture.detectChanges();

            let emitted: any;
            component.formAction.subscribe((d: unknown) => emitted = d);

            await component.onCustomButtonClick({
                id: 'custom_button',
                label: 'Custom Button',
                action: () => false
            });

            expect(emitted).toBeUndefined();
        });

        it('skips schema button action scripts when runFormScripts is false', async () => {
            fixture.detectChanges();

            (mockFormContext as any).actionsConfig.set({
                submit: { label: 'Submit', visible: true, type: 'primary' },
                approve: { label: 'Approve', visible: true, action: "frm.msgprint('approved')" }
            });

            mockFormContext.execute.mockClear();
            component.runFormScripts = false;

            await component.onAction('approve');

            expect(mockFormContext.execute).not.toHaveBeenCalled();
        });

        it('does not emit when a runtime action returns false', async () => {
            fixture.detectChanges();

            const runtimeAction = vi.fn().mockName('runtimeAction').mockReturnValue(false);
            (mockFormContext as any).actionsConfig.set({
                submit: { label: 'Submit', visible: true, type: 'primary' },
                approve: { label: 'Approve', visible: true, runtimeAction }
            });

            let emitted: any;
            component.formAction.subscribe((d: unknown) => emitted = d);

            await component.onAction('approve');

            expect(runtimeAction).toHaveBeenCalledWith(mockFormContext as any, {
                action: 'approve',
                label: 'Approve',
                source: 'custom'
            });
            expect(emitted).toBeUndefined();
        });

        it('waits for async runtime actions before emitting to the host', async () => {
            fixture.detectChanges();

            const runtimeAction = vi.fn().mockName('runtimeAction').mockResolvedValue(false);
            (mockFormContext as any).actionsConfig.set({
                submit: { label: 'Submit', visible: true, type: 'primary' },
                decline: { label: 'Decline', visible: true, runtimeAction }
            });

            let emitted: any;
            component.formAction.subscribe((d: unknown) => emitted = d);

            await component.onAction('decline');

            expect(runtimeAction).toHaveBeenCalledWith(mockFormContext as any, {
                action: 'decline',
                label: 'Decline',
                source: 'custom'
            });
            expect(emitted).toBeUndefined();
        });
    });

    it('rebuilds runtime context when runFormScripts changes after init', () => {
        fixture.detectChanges();
        mockFormContext.initialize.mockClear();
        mockFormContext.execute.mockClear();
        mockFormContext.trigger.mockClear();
        mockFormContext.destroy.mockClear();

        component.runFormScripts = false;
        component.ngOnChanges({
            runFormScripts: {
                currentValue: false,
                previousValue: true,
                firstChange: false,
                isFirstChange: () => false
            }
        });

        expect(mockFormContext.destroy).toHaveBeenCalled();
        expect(mockFormContext.initialize).toHaveBeenCalledWith(component.document, component.formData, component.metadata);
        expect(mockFormContext.execute).not.toHaveBeenCalled();
        expect(mockFormContext.trigger).toHaveBeenCalledWith('refresh');
    });

    describe('onFieldChange()', () => {
        it('should call triggerChange with fieldname and value', () => {
            component.document = { name: 'Test', sections: [] };
            fixture.detectChanges();

            component.formData['name'] = 'Alice';
            component.onFieldChange('name');

            expect(mockFormContext.triggerChange).toHaveBeenCalledWith('name', 'Alice');
        });
    });

    describe('toggleSection()', () => {
        it('should toggle collapsed state via set_section_property', () => {
            // Return false (not collapsed) as current state
            const collapsedSignal = signal(false);
            mockFormContext.getSectionSignal.mockImplementation((id, prop) => {
                if (prop === 'collapsed')
                    return collapsedSignal;
                return signal(false);
            });

            component.toggleSection('s1');

            expect(mockFormContext.set_section_property).toHaveBeenCalledWith('s1', 'collapsed', true);
        });
    });

    describe('validateForm()', () => {
        it('should return false and show alert when mandatory field is empty', () => {
            component.document = {
                name: 'Test',
                sections: [{
                    id: 's1', columns: [{
                        id: 'c1', fields: [
                            { id: 'f1', fieldtype: 'Data', fieldname: 'name', label: 'Name', mandatory: true }
                        ]
                    }]
                }]
            };

            mockFormContext.getFieldSignal.mockReturnValue(signal(false)); // hidden = false
            mockFormContext.getSectionSignal.mockReturnValue(signal(false)); // hidden = false

            // Spy mandatory signal
            const mandatorySignal = signal(true);
            mockFormContext.getFieldSignal.mockImplementation((fn: string, prop: string) => {
                if (prop === 'mandatory')
                    return mandatorySignal;
                return signal(false);
            });

            component.formData = { name: '' };
            fixture.detectChanges();

            const result = component.validateForm();
            expect(result).toBe(false);
            expect(mockUtils.show_alert).toHaveBeenCalledWith(expect.any(String), 'error');
        });
    });

    describe('MultiSelect and Code fields', () => {
        const doc = (fields: any[]) => ({ name: 'Test', sections: [{ id: 's1', columns: [{ id: 'c1', fields }] }] });

        it('loads MultiSelect values as lists from text or defaults', () => {
            component.document = doc([
                { id: 'a', fieldtype: 'MultiSelect', fieldname: 'channels', label: 'Channels', options: 'email\nsms' },
                { id: 'b', fieldtype: 'MultiSelect', fieldname: 'tags', label: 'Tags', options: 'x\ny', default: 'x' }
            ]);
            component.initialData = { channels: 'email, sms' };
            fixture.detectChanges();
            expect(component.formData['channels']).toEqual(['email', 'sms']);
            expect(component.formData['tags']).toEqual(['x']);
        });

        it('rejects values the options do not offer, in fields and rows, unless the field is read-only', () => {
            component.document = doc([
                { id: 'a', fieldtype: 'Select', fieldname: 'status', label: 'Status', options: 'Todo\nDone' },
                { id: 'b', fieldtype: 'ChildTable', fieldname: 'parts', label: 'Parts', table_fields: [
                    { id: 'c', fieldtype: 'Select', fieldname: 'state', label: 'State', options: 'Todo\nDone' }] }
            ]);
            let locked = false;
            mockFormContext.getFieldSignal.mockImplementation((fn: string, prop: string) => signal(prop === 'options' ? undefined : prop === 'read_only' && locked));
            fixture.detectChanges();
            component.formData = { status: 'Open', parts: [{ state: 'Open' }] };
            expect(component.validateForm()).toBe(false);
            expect(component.validationErrors).toEqual(['status', 'parts.state']);
            locked = true;
            expect(component.validateForm()).toBe(true);
            locked = false;
            component.formData = { status: 'Done', parts: [{ state: 'Todo' }] };
            expect(component.validateForm()).toBe(true);
        });

        it('rejects an empty mandatory MultiSelect and invalid JSON in a Code field', () => {
            component.document = doc([
                { id: 'a', fieldtype: 'MultiSelect', fieldname: 'channels', label: 'Channels', options: 'email', mandatory: true },
                { id: 'b', fieldtype: 'Code', fieldname: 'conditions', label: 'Conditions', options: 'json' }
            ]);
            mockFormContext.getFieldSignal.mockImplementation((fn: string, prop: string) => signal(prop === 'options' ? undefined : prop === 'mandatory' && fn === 'channels'));
            fixture.detectChanges();
            component.formData = { channels: [], conditions: '[1,' };
            expect(component.validateForm()).toBe(false);
            component.formData = { channels: ['email'], conditions: '[1]' };
            expect(component.validateForm()).toBe(true);
        });
    });

    describe('isValidRegex()', () => {
        it('should return true for empty value', () => {
            expect(component.isValidRegex('f', '[0-9]+', '')).toBe(true);
        });

        it('resolves built-in regex presets such as Url', () => {
            component.formData['website'] = 'example.com/path';
            expect(component.isValidRegex('website', 'Url')).toBe(true);
            component.formData['website'] = 'not a valid address';
            expect(component.isValidRegex('website', 'Url')).toBe(false);
        });

        it('should return true when value matches regex', () => {
            component.formData['phone'] = '12345';
            expect(component.isValidRegex('phone', '^[0-9]+$')).toBe(true);
        });

        it('should return false when value does not match regex', () => {
            component.formData['phone'] = 'abc';
            expect(component.isValidRegex('phone', '^[0-9]+$')).toBe(false);
        });
    });

    describe('readonly preset links', () => {
        it('keeps populated readonly document links navigable and empty links locked', () => {
            mockFormContext.getFieldSignal.mockReturnValue(signal(true));
            const field: any = { id: 'ref', fieldtype: 'Link', fieldname: 'reference', label: 'Record', options: 'Project', read_only: true };
            component.formData = { reference: 'project-id' };
            expect(component.shouldShowReadonlyOverlay(field)).toBe(false);
            component.formData = { reference: '' };
            expect(component.shouldShowReadonlyOverlay(field)).toBe(true);
        });

        it('does not add a blocking readonly overlay for readonly url preset fields', () => {
            const readonlySignal = signal(true);
            mockFormContext.getFieldSignal.mockImplementation((fieldname: string, prop: string) => {
                if (fieldname === 'website' && prop === 'read_only')
                    return readonlySignal;
                return signal(false);
            });

            component.document = {
                name: 'Readonly Links',
                sections: [{
                    id: 's1',
                    columns: [{
                        id: 'c1',
                        fields: [
                            { id: 'f1', fieldtype: 'Data', fieldname: 'website', label: 'Website', regex: 'Url', read_only: true }
                        ]
                    }]
                }]
            };
            component.formData = { website: 'example.com' };

            expect(component.shouldShowReadonlyOverlay(component.document.sections[0].columns[0].fields[0])).toBe(false);
        });
    });

    describe('getIntroClass()', () => {
        it('should return blue class for blue', () => {
            expect(component.getIntroClass('blue')).toContain('vf-info');
        });

        it('should fall back to gray for unknown color', () => {
            expect(component.getIntroClass('unknown')).toContain('vf-neutral');
        });
    });
});
