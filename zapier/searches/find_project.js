import { get } from '../client.js';

const FIELDS = [
  { key: 'id', label: 'Project ID' },
  { key: 'name', label: 'Name' },
  { key: 'domain', label: 'Domain' },
  { key: 'site_base_url', label: 'Site URL' },
  { key: 'language', label: 'Language' },
  { key: 'role', label: 'Your Role' },
];

export default {
  key: 'find_project',
  noun: 'Project',
  display: { label: 'Find Project', description: 'Finds a project by its name or domain.' },
  operation: {
    inputFields: [
      {
        key: 'text',
        label: 'Name or domain',
        type: 'string',
        required: true,
        placeholder: 'acme.com',
      },
    ],
    perform: async (z, { inputData }) => {
      const text = inputData.text.trim().toLowerCase();
      const matches = (project, test) => [project.name, project.domain].some((v) => test(v.toLowerCase()));
      const { projects } = await get(z, '/projects');
      const found = projects.filter((project) => matches(project, (v) => v.includes(text)));
      // Zapier takes the first result, so an exact match goes before a longer name.
      const exact = (project) => Number(matches(project, (v) => v === text));
      return found
        .sort((a, b) => exact(b) - exact(a))
        .map((project) => Object.fromEntries(FIELDS.map(({ key }) => [key, project[key]])));
    },
    sample: {
      id: '0199f0c8-1111-7000-8000-000000000001',
      name: 'Acme blog',
      domain: 'acme.com',
      site_base_url: 'https://acme.com',
      language: 'en',
      role: 'owner',
    },
    outputFields: FIELDS,
  },
};
