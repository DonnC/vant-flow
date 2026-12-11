import type { DocumentDefinition, DocumentField, DocumentSection } from "vant-flow";

export class VantMockGenerator {
    generateData(schema: DocumentDefinition): any {
        const data: any = {};
        const fields = this.getAllFields(schema);

        for (const field of fields) {
            const value = field.default !== undefined ? field.default : this.generateFieldValue(field);
            this.assignFieldValue(data, field, value);
        }

        return data;
    }

    private generateFieldValue(field: DocumentField | any): any {
        switch (field.fieldtype) {
            case 'Data':
            case 'Text':
            case 'Password':
                return `Sample ${field.label}`;
            case 'Int':
            case 'Float':
                return Math.floor(Math.random() * 100);
            case 'Check':
                return 1;
            case 'Date':
                return new Date().toISOString().split('T')[0];
            case 'Datetime':
                return new Date().toISOString();
            case 'Time':
                return "14:30";
            case 'Color':
                return '#16895A';
            case 'Select':
                return this.optionValues(field.options)[0] ?? 'Option 1';
            case 'MultiSelect':
                return this.optionValues(field.options).slice(0, 2);
            case 'Code':
                return String(field.options || '').trim().toLowerCase() === 'json' ? '{"sample": true}' : `Sample ${field.label}`;
            case 'Table':
                return [this.generateTableRow(field.table_fields || [])];
            case 'Attach':
                return JSON.stringify([{ name: 'sample.pdf', size: 1024, type: 'application/pdf', url: '#' }]);
            case 'Signature':
                return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
            case 'Text Editor':
                return field.options || '<p>Default AI-generated content for ' + field.label + '</p>';
            case 'Link':
                return {
                    [field.link_config?.mapping?.id || 'id']: 'LINK-REC-001',
                    [field.link_config?.mapping?.title || 'title']: `Sample ${field.label}`,
                    ...(field.link_config?.mapping?.description
                        ? { [field.link_config.mapping.description]: `Description for ${field.label}` }
                        : {})
                };
            case 'Button':
                return null;
            default:
                return null;
        }
    }

    /** Option values from `value` or `value | Label` lines. */
    private optionValues(options?: string): string[] {
        return (options || '').split('\n').map(line => line.split('|')[0].trim()).filter(Boolean);
    }

    private generateTableRow(columns: any[]): any {
        const row: any = { idx: 1 };
        for (const col of columns) {
            row[col.fieldname] = this.generateFieldValue(col);
        }
        return row;
    }

    private assignFieldValue(target: any, field: DocumentField, value: any) {
        if (!field.data_group) {
            target[field.fieldname] = value;
            return;
        }

        const segments = field.data_group.split('.').filter(Boolean);
        let cursor = target;
        for (const segment of segments) {
            cursor[segment] = cursor[segment] ?? {};
            cursor = cursor[segment];
        }
        cursor[field.fieldname] = value;
    }

    private getAllFields(schema: DocumentDefinition): DocumentField[] {
        const fields: DocumentField[] = [];
        const sections: DocumentSection[] = schema.steps
            ? schema.steps.flatMap((s: { sections: DocumentSection[] }) => s.sections)
            : (schema.sections || []);

        for (const section of sections) {
            for (const col of section.columns) {
                fields.push(...col.fields);
            }
        }
        return fields;
    }
}
