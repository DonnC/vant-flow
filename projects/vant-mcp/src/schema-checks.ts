/** Structural checks for a Vant form schema, used by verify_schema and the build tools. */

export const VALID_FIELD_TYPES = new Set([
    "Data", "Select", "MultiSelect", "Link", "Check", "Int", "Text", "Date", "Float",
    "Password", "Button", "Text Editor", "Code", "Table", "Datetime", "Time",
    "Signature", "Attach", "Color", "Html", "Currency", "Percent", "Duration"
]);

export const VALID_TABLE_CHILD_TYPES = new Set([
    "Data", "Select", "MultiSelect", "Link", "Check", "Int", "Text", "Date", "Float",
    "Password", "Button", "Text Editor", "Datetime", "Time",
    "Signature", "Attach", "Color", "Currency", "Percent", "Duration"
]);

export const VALID_INTRO_COLORS = new Set(["blue", "orange", "red", "green", "yellow", "gray"]);
export const VALID_HTTP_METHODS = new Set(["GET", "POST"]);
export const VALID_CAPTURE_MODES = new Set(["user", "environment"]);

export function isPlainObject(value: any) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}

export function flattenSections(schema: any): any[] {
    return Array.isArray(schema?.steps)
        ? schema.steps.flatMap((step: any) => step?.sections || [])
        : (schema?.sections || []);
}

export function verifyTableField(tableField: any, pathPrefix: string) {
    const issues: string[] = [];
    if (!Array.isArray(tableField.table_fields) || tableField.table_fields.length === 0) {
        issues.push(`${pathPrefix}.table_fields must be a non-empty array.`);
        return issues;
    }

    const childFieldnames = new Set<string>();
    tableField.table_fields.forEach((col: any, index: number) => {
        const colPath = `${pathPrefix}.table_fields[${index}]`;
        if (!col?.id || typeof col.id !== "string") issues.push(`${colPath}.id is required.`);
        if (!col?.fieldname || typeof col.fieldname !== "string") {
            issues.push(`${colPath}.fieldname is required.`);
        } else if (childFieldnames.has(col.fieldname)) {
            issues.push(`${colPath}.fieldname duplicates another table child fieldname.`);
        } else {
            childFieldnames.add(col.fieldname);
        }
        if (!col?.label || typeof col.label !== "string") issues.push(`${colPath}.label is required.`);
        if (!VALID_TABLE_CHILD_TYPES.has(col?.fieldtype)) {
            issues.push(`${colPath}.fieldtype must be a supported non-Table field type.`);
        }
        if (col?.fieldtype === "Select" && typeof col.options !== "string") {
            issues.push(`${colPath}.options must be a newline-separated string for Select.`);
        }
        if (col?.fieldtype === "Attach") {
            const attachConfig = col.attach_config;
            if (attachConfig && !isPlainObject(attachConfig)) {
                issues.push(`${colPath}.attach_config must be an object.`);
            }
            if (attachConfig?.capture_mode && !VALID_CAPTURE_MODES.has(attachConfig.capture_mode)) {
                issues.push(`${colPath}.attach_config.capture_mode must be "user" or "environment".`);
            }
        }
    });

    return issues;
}

export function verifySchemaShape(schema: any): string[] {
    const issues: string[] = [];
    if (!isPlainObject(schema)) {
        return ["Schema must be an object."];
    }

    if (!schema.name || typeof schema.name !== "string") {
        issues.push("DocumentDefinition.name is required.");
    }

    if (schema.intro_color && !VALID_INTRO_COLORS.has(schema.intro_color)) {
        issues.push("DocumentDefinition.intro_color must be one of blue, orange, red, or gray.");
    }

    if (schema.is_stepper && (!Array.isArray(schema.steps) || schema.steps.length === 0)) {
        issues.push("Stepper forms must define a non-empty steps array.");
    }

    if (schema.steps && !Array.isArray(schema.steps)) {
        issues.push("DocumentDefinition.steps must be an array when present.");
    }

    if (schema.sections && !Array.isArray(schema.sections)) {
        issues.push("DocumentDefinition.sections must be an array when present.");
    }

    if (schema.actions && !isPlainObject(schema.actions)) {
        issues.push("DocumentDefinition.actions must be an object.");
    }

    if (isPlainObject(schema.actions)) {
        Object.entries(schema.actions).forEach(([key, value]) => {
            const actionConfig = value as Record<string, any>;
            if (!isPlainObject(actionConfig)) {
                issues.push(`actions.${key} must be an object.`);
                return;
            }
            if (typeof actionConfig.label !== "string") issues.push(`actions.${key}.label is required.`);
            if (typeof actionConfig.visible !== "boolean") issues.push(`actions.${key}.visible must be boolean.`);
        });
    }

    if (Array.isArray(schema.steps)) {
        schema.steps.forEach((step: any, index: number) => {
            const stepPath = `steps[${index}]`;
            if (!step?.id || typeof step.id !== "string") issues.push(`${stepPath}.id is required.`);
            if (!step?.title || typeof step.title !== "string") issues.push(`${stepPath}.title is required.`);
            if (!Array.isArray(step?.sections) || step.sections.length === 0) {
                issues.push(`${stepPath}.sections must be a non-empty array.`);
            }
        });
    }

    const sections = flattenSections(schema);
    if (!Array.isArray(sections) || sections.length === 0) {
        issues.push("Schema must contain at least one section or step section.");
        return issues;
    }

    const fieldnames = new Set<string>();

    sections.forEach((section: any, sectionIndex: number) => {
        const sectionPath = `sections[${sectionIndex}]`;
        if (!section?.id || typeof section.id !== "string") {
            issues.push(`${sectionPath}.id is required.`);
        }
        if (!Array.isArray(section?.columns) || section.columns.length === 0) {
            issues.push(`${sectionPath}.columns must be a non-empty array.`);
            return;
        }
        if (section.columns_count !== undefined && section.columns_count !== section.columns.length) {
            issues.push(`${sectionPath}.columns_count should match columns.length.`);
        }

        section.columns.forEach((column: any, colIndex: number) => {
            const colPath = `${sectionPath}.columns[${colIndex}]`;
            if (!column?.id || typeof column.id !== "string") {
                issues.push(`${colPath}.id is required.`);
            }
            if (!Array.isArray(column?.fields)) {
                issues.push(`${colPath}.fields must be an array.`);
                return;
            }

            column.fields.forEach((field: any, fieldIndex: number) => {
                const fieldPath = `${colPath}.fields[${fieldIndex}]`;
                if (!field?.id || typeof field.id !== "string") issues.push(`${fieldPath}.id is required.`);
                if (!field?.fieldname || typeof field.fieldname !== "string") {
                    issues.push(`${fieldPath}.fieldname is required.`);
                } else if (fieldnames.has(field.fieldname)) {
                    issues.push(`${fieldPath}.fieldname duplicates another fieldname.`);
                } else {
                    fieldnames.add(field.fieldname);
                }
                if (!field?.label || typeof field.label !== "string") issues.push(`${fieldPath}.label is required.`);
                if (!VALID_FIELD_TYPES.has(field?.fieldtype)) issues.push(`${fieldPath}.fieldtype is not a supported Vant field type.`);
                if (field?.depends_on !== undefined && typeof field.depends_on !== "string") issues.push(`${fieldPath}.depends_on must be a string.`);
                if (field?.mandatory_depends_on !== undefined && typeof field.mandatory_depends_on !== "string") issues.push(`${fieldPath}.mandatory_depends_on must be a string.`);
                if (field?.data_group !== undefined && typeof field.data_group !== "string") issues.push(`${fieldPath}.data_group must be a string.`);
                if (field?.fieldtype === "Select" && typeof field.options !== "string") issues.push(`${fieldPath}.options must be a newline-separated string for Select.`);
                if ((field?.fieldtype === "Attach" || field?.fieldtype === "Signature") && field.data_group !== "files") {
                    issues.push(`${fieldPath}.data_group should be "files" for ${field.fieldtype}.`);
                }
                if ((field?.fieldtype === "Attach" || field?.fieldtype === "Signature") && field.attach_config) {
                    if (!isPlainObject(field.attach_config)) {
                        issues.push(`${fieldPath}.attach_config must be an object.`);
                    } else if (field.attach_config.capture_mode && !VALID_CAPTURE_MODES.has(field.attach_config.capture_mode)) {
                        issues.push(`${fieldPath}.attach_config.capture_mode must be "user" or "environment".`);
                    }
                }
                if (field?.fieldtype === "Link") {
                    if (!isPlainObject(field.link_config)) {
                        issues.push(`${fieldPath}.link_config is required for Link fields.`);
                    } else {
                        if (typeof field.link_config.data_source !== "string" || !field.link_config.data_source.trim()) issues.push(`${fieldPath}.link_config.data_source is required.`);
                        if (!isPlainObject(field.link_config.mapping)) {
                            issues.push(`${fieldPath}.link_config.mapping is required.`);
                        } else {
                            if (typeof field.link_config.mapping.id !== "string") issues.push(`${fieldPath}.link_config.mapping.id is required.`);
                            if (typeof field.link_config.mapping.title !== "string") issues.push(`${fieldPath}.link_config.mapping.title is required.`);
                        }
                        if (field.link_config.method && !VALID_HTTP_METHODS.has(field.link_config.method)) {
                            issues.push(`${fieldPath}.link_config.method must be GET or POST.`);
                        }
                    }
                }
                if (field?.fieldtype === "Table") {
                    issues.push(...verifyTableField(field, fieldPath));
                }
            });
        });
    });

    return issues;
}
