import type { FieldType } from "vant-flow";
import type { FieldBlueprint, FormBlueprint, SectionBlueprint } from "./schema-builder.js";

/** Turns a plain-language form request into a blueprint: title, sections or steps, and guessed field types. */
export function blueprintFromPrompt(prompt: string): FormBlueprint {
    const cleanedPrompt = prompt.replace(/\s+/g, ' ').trim();
    const isStepper = shouldUseStepper(cleanedPrompt);
    const requirements = extractRequirements(cleanedPrompt);
    const sections = buildSectionsFromRequirements(cleanedPrompt, requirements);
    const title = extractTitle(cleanedPrompt, sections);

    const blueprint: FormBlueprint = {
        title,
        description: buildPromptDescription(cleanedPrompt, title),
        is_stepper: isStepper,
        sections
    };

    if (isStepper) {
        const steps = extractStepBlueprints(cleanedPrompt);
        if (steps.length > 0) {
            blueprint.steps = steps;
            delete blueprint.sections;
        }
    }

    return blueprint;
}

export function slugify(text: string): string {
    return text.toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '_')
        .replace(/^-+|-+$/g, '');
}

function extractStepBlueprints(prompt: string): Array<{ title: string; description?: string; sections: SectionBlueprint[] }> {
    const normalized = prompt
        .replace(/^\s*\d+\s*-\s*step\s+/i, '')
        .replace(/^\s*\d+\s*step\s+/i, '')
        .trim();

    const parts = normalized
        .split(/\bthen\b|\bfinally\b|\bnext\b/gi)
        .map(part => part.replace(/^[,\s]+|[,\s]+$/g, '').trim())
        .filter(Boolean);

    if (parts.length < 2) {
        return [];
    }

    return parts.map((part, index) => {
        const requirements = extractRequirements(part);
        const sections = buildSectionsFromRequirements(part, requirements);
        return {
            title: extractStepTitle(part, index, sections),
            sections
        };
    });
}

function extractStepTitle(segment: string, index: number, sections: SectionBlueprint[]): string {
    const captureMatch = segment.match(/(?:with|capture|collect|include|record|gather)\s+(.+)/i);
    const source = captureMatch?.[1] || segment;
    const fragment = source
        .split(/,|and/)[0]
        ?.replace(/^(a|an|the)\s+/i, '')
        .trim();

    if (fragment) {
        return toTitleCase(fragment);
    }

    if (sections[0]?.label) {
        return sections[0].label;
    }

    return `Step ${index + 1}`;
}

function extractTitle(prompt: string, sections: SectionBlueprint[]): string {
    const explicitMatch = prompt.match(/(?:create|build|generate|draft|scaffold)\s+(?:a|an|new)?\s*(.*?)(?:\s+form|\s+request|\s+application|\.|$)/i);
    if (explicitMatch?.[1]) {
        return toTitleCase(`${explicitMatch[1].trim()} Form`);
    }

    const firstSection = sections[0]?.label;
    if (firstSection) {
        return `${firstSection} Form`;
    }

    return "New Vant Form";
}

function buildPromptDescription(prompt: string, title: string): string {
    const compact = prompt.replace(/\s+/g, ' ').trim();
    const withoutLead = compact
        .replace(/^(create|build|generate|draft|scaffold)\s+(?:a|an|new)?\s*/i, '')
        .replace(/\bform\b/gi, '')
        .replace(/["']/g, '')
        .trim();

    const sentence = withoutLead
        ? capitalize(withoutLead.replace(/\s+/g, ' '))
        : `${title} generated from a natural-language prompt`;

    return sentence.length > 140 ? `${sentence.slice(0, 137).trimEnd()}...` : sentence;
}

function parseSection(text: string): SectionBlueprint {
    const parts = text.split(/with|:|contains/i);
    const label = parts[0].trim() || "Information";
    const fieldsContent = parts[1] || parts[0];
    const labels = fieldsContent.split(/,|and/).map(s => s.trim().replace(/^a\s+|^an\s+/i, '')).filter(s => s.length > 1);

    return {
        label: capitalize(label),
        fields: labels.map(l => {
            // Check for explicit Vant-native type hinting like "Amount:Float" or "Choice:Select"
            // Support both full names and common shorthand
            const typeHintPattern = /(Data|MultiSelect|Select|Link|Check|Int|Text|Date|Float|Password|Button|Text Editor|Code|Table|Datetime|Time|Signature|Attach)/i;
            const hintMatch = l.match(new RegExp(`^(.*?)\\s?[:\\[\\(]?(${typeHintPattern.source})[\\)\\]]?$`, 'i'));

            if (hintMatch) {
                return {
                    label: capitalize(hintMatch[1].trim()),
                    fieldtype: normalizeFieldType(hintMatch[2].trim())
                };
            }

            return {
                label: capitalize(l),
                fieldtype: inferFieldType(l)
            };
        })
    };
}

function normalizeFieldType(type: string): FieldType {
    const t = type.toLowerCase();
    if (t === 'text editor') return 'Text Editor';
    if (t === 'multiselect' || t === 'multi select') return 'MultiSelect';
    if (t === 'datetime') return 'Datetime';
    // Capitalize first letter for standard types
    const normalized = t.charAt(0).toUpperCase() + t.slice(1);
    // Valid Vant Types as of projects/vant-flow/src/lib/models/document.model.ts
    const validTypes: FieldType[] = [
        'Data', 'Select', 'Link', 'Check', 'Int', 'Text', 'Date', 'Float',
        'Password', 'Button', 'Text Editor', 'Code', 'Table', 'Datetime', 'Time',
        'Signature', 'Attach', 'MultiSelect', 'Color', 'Html'
    ];
    return validTypes.find(vt => vt.toLowerCase() === t) || 'Data';
}

function inferFieldType(label: string): FieldType {
    const l = label.toLowerCase();

    // Structural & Semantic Vant-native Inference
    // We look for nouns that ARE Vant types or their direct synonyms
    if (l.includes("date") && l.includes("time")) return "Datetime";
    if (l.includes("date") || l.includes("calendar")) return "Date";
    if (l.includes("time") || l.includes("clock")) return "Time";
    if (l.includes("colour") || l.includes("color")) return "Color";
    if (l.includes("select") || l.includes("dropdown") || l.includes("choice") || l.includes("selector")) return "Select";
    if (l.includes("check") || l.includes("toggle") || l.includes("switch")) return "Check";
    if (l.includes("float") || l.includes("decimal") || l.includes("amount")) return "Float";
    if (l.includes("int") || l.includes("integer") || l.includes("count") || l.includes("number")) return "Int";
    if (l.includes("editor") || l.includes("rich text") || l.includes("html")) return "Text Editor";
    if (l.includes("attach") || l.includes("upload") || l.includes("file")) return "Attach";
    if (l.includes("password") || l.includes("secret")) return "Password";
    if (l.includes("table") || l.includes("grid") || l.includes("list")) return "Table";
    if (l.includes("sign")) return "Signature";
    if (l.includes("link") || l.includes("ref")) return "Link";
    if (l.includes("button") || l.includes("trigger")) return "Button";
    if (l.includes("text") || l.includes("memo") || l.includes("long")) return "Text";

    return "Data";
}

function shouldUseStepper(prompt: string): boolean {
    const p = prompt.toLowerCase();
    return p.includes('stepper')
        || p.includes('multi-step')
        || p.includes('multi step')
        || p.includes('wizard')
        || p.includes('step ');
}

function extractRequirements(prompt: string): string[] {
    const normalized = prompt
        .replace(/\bmake\s+(.+?)\s+a\s+table\b/ig, '$1 table')
        .replace(/\bturn\s+(.+?)\s+into\s+a\s+table\b/ig, '$1 table');

    const clauses = normalized.split(/[.;\n]+/).map(part => part.trim()).filter(Boolean);
    const collected: string[] = [];

    for (const clause of clauses) {
        if (/^(create|build|generate|draft|scaffold)\b.*\b(form|request|application)\b/i.test(clause)) {
            continue;
        }
        const captureMatch = clause.match(/(?:capture|collect|include|record|gather|need|with|containing|contains)\s+(.+)/i);
        if (captureMatch?.[1]) {
            collected.push(...splitRequirementList(captureMatch[1]));
        } else {
            collected.push(...splitRequirementList(clause));
        }
    }

    return Array.from(new Set(collected
        .map(item => item.replace(/^and\s+/i, '').trim())
        .filter(item => item.length > 1)));
}

function splitRequirementList(text: string): string[] {
    return text
        .split(/,(?![^(]*\))|\band\b/gi)
        .map(item => item.trim())
        .filter(Boolean);
}

function buildSectionsFromRequirements(prompt: string, requirements: string[]): SectionBlueprint[] {
    const buckets = new Map<string, FieldBlueprint[]>();
    const order: string[] = [];

    const pushField = (sectionLabel: string, field: FieldBlueprint) => {
        if (!buckets.has(sectionLabel)) {
            buckets.set(sectionLabel, []);
            order.push(sectionLabel);
        }
        const fields = buckets.get(sectionLabel)!;
        const fieldname = field.fieldname || slugify(field.label);
        if (!fields.some(existing => (existing.fieldname || slugify(existing.label)) === fieldname)) {
            fields.push({ ...field, fieldname });
        }
    };

    for (const requirement of requirements) {
        const entries = expandRequirement(requirement, prompt);
        entries.forEach(entry => pushField(entry.section, entry.field));
    }

    if (order.length === 0) {
        pushField('General Information', {
            label: 'Description',
            fieldname: 'description',
            fieldtype: 'Text',
            mandatory: true
        });
    }

    return order.map(label => ({
        label,
        columns_count: label === 'Approvals' ? 2 : 1,
        fields: buckets.get(label) || []
    }));
}

function expandRequirement(requirement: string, prompt: string): Array<{ section: string; field: FieldBlueprint }> {
    const lower = requirement.toLowerCase();
    if (lower.includes('table') || lower.includes('grid') || lower.includes('list')) {
        return [{
            section: 'Line Items',
            field: createPresetTableField(toTitleCase(requirement.replace(/\btable\b/ig, '').trim() || 'Line Items'), [
                { label: 'Item Name', fieldtype: 'Data', mandatory: true },
                { label: 'Quantity', fieldtype: 'Int', mandatory: true },
                { label: 'Notes', fieldtype: 'Text', mandatory: false }
            ])
        }];
    }

    if (lower.includes('attach') || lower.includes('upload') || lower.includes('document') || lower.includes('receipt') || lower.includes('evidence') || lower.includes('image') || lower.includes('pdf')) {
        return [{
            section: 'Attachments',
            field: createPresetField(toTitleCase(requirement), 'Attach', {
                mandatory: true,
                data_group: 'files',
                options: '.pdf,.png,.jpg,.jpeg | 10MB | 5'
            })
        }];
    }

    if (lower.includes('signature') || lower.includes('sign off') || lower.includes('sign-off') || lower.includes('approval') || lower.includes('authorize')) {
        return [{
            section: 'Approvals',
            field: createPresetField(toTitleCase(requirement), 'Signature', {
                mandatory: true,
                data_group: 'files'
            })
        }];
    }

    const label = toTitleCase(requirement.replace(/^capture\s+/i, ''));
    const fieldtype = inferFieldType(requirement);
    const section = resolveSectionForField(requirement, prompt);
    const props: Partial<FieldBlueprint> = { mandatory: true };

    if (fieldtype === 'Attach' || fieldtype === 'Signature') {
        props.data_group = 'files';
    }

    if (fieldtype === 'Select' && !props.options) {
        props.options = 'Option 1\nOption 2\nOption 3';
    }

    return [{
        section,
        field: createPresetField(label, fieldtype, props)
    }];
}

function createPresetField(label: string, fieldtype: FieldType, props: Partial<FieldBlueprint> = {}): FieldBlueprint {
    return {
        label,
        fieldname: props.fieldname || slugify(label),
        fieldtype,
        mandatory: props.mandatory ?? true,
        read_only: props.read_only,
        hidden: props.hidden,
        placeholder: props.placeholder,
        description: props.description,
        options: props.options,
        link_config: props.link_config,
        regex: props.regex,
        default: props.default,
        data_group: props.data_group,
        depends_on: props.depends_on
    };
}

function createPresetTableField(label: string, columns: FieldBlueprint['table_fields']): FieldBlueprint {
    return {
        label,
        fieldname: slugify(label),
        fieldtype: 'Table',
        mandatory: true,
        table_fields: columns
    };
}

function resolveSectionForField(requirement: string, prompt: string): string {
    const lower = requirement.toLowerCase();
    const fieldtype = inferFieldType(requirement);

    if (fieldtype === 'Signature') return 'Approvals';
    if (fieldtype === 'Attach') return 'Attachments';
    if (fieldtype === 'Table') return 'Line Items';

    if (lower.includes('contact') || lower.includes('phone') || lower.includes('email') || lower.includes('address')) {
        return 'Contact Information';
    }
    if (lower.includes('date') || lower.includes('time') || lower.includes('schedule') || lower.includes('deadline')) {
        return 'Timeline';
    }
    if (lower.includes('amount') || lower.includes('price') || lower.includes('cost') || lower.includes('quantity') || lower.includes('rate')) {
        return 'Financial Details';
    }
    if (lower.includes('comment') || lower.includes('description') || lower.includes('reason') || lower.includes('note')) {
        return 'Notes';
    }
    return 'Main Details';
}

function toTitleCase(text: string): string {
    return text
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1) : word)
        .join(' ');
}

export function capitalize(text: string): string {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
}
