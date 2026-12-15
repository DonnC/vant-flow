import { DocumentField } from '../../models/document.model';
import { rowPromptFields } from './renderer-support';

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
