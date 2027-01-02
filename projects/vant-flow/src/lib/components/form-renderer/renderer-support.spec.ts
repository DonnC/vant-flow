import { DocumentField } from '../../models/document.model';
import { rowPromptFields, showsReadonlyOverlay } from './renderer-support';

describe('row editor fields', () => {
  it('keep where a Link column searches and what an Attach column accepts', () => {
    const link_config = { data_source: '/api/users', mapping: { id: 'id', title: 'title' } };
    const attach_config = { max_files: 2 } as DocumentField['attach_config'];
    const table = {
      id: 't', fieldname: 'items', label: 'Items', fieldtype: 'ChildTable',
      table_fields: [
        { id: 'a', fieldname: 'assigned_to', label: 'Assigned to', fieldtype: 'Link', options: 'User', link_config },
        { id: 'f', fieldname: 'photo', label: 'Photo', fieldtype: 'Attach', attach_config }
      ]
    } as DocumentField;
    const [assigned, photo] = rowPromptFields(table, { assigned_to: 'u1' }, false);
    expect(assigned.link_config).toEqual(link_config);
    expect(assigned.default).toBe('u1');
    expect(photo.attach_config).toEqual(attach_config);
  });
});

describe('read-only cover', () => {
  it('covers read-only inputs but never an HTML field, so its links stay clickable', () => {
    const data = { id: 'd', fieldname: 'name', label: 'Name', fieldtype: 'Data' } as DocumentField;
    const html = { id: 'h', fieldname: 'files_view', label: 'Files', fieldtype: 'Html' } as DocumentField;
    expect(showsReadonlyOverlay(data, 'x', true, undefined)).toBe(true);
    expect(showsReadonlyOverlay(html, '<a href="/x">x</a>', true, undefined)).toBe(false);
    expect(showsReadonlyOverlay(html, '', true, undefined)).toBe(false);
  });
});
