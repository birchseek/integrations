import { createAction, Property } from '@activepieces/pieces-framework';

import { birchseekAuth } from '../common/auth';
import { listProjects, type Project } from '../common/props';

export const findProject = createAction({
  auth: birchseekAuth,
  name: 'find_project',
  displayName: 'Find Project',
  description: 'Finds projects by name or domain.',
  aiMetadata: {
    description:
      'Finds BirchSeek projects whose name or domain contains a text, exact matches first. Use it to get the project ID that the other actions need. Read-only.',
    idempotent: true,
  },
  outputSchema: {
    itemLabel: '{name}',
    fields: [
      { key: 'id', label: 'Project ID' },
      { key: 'name', label: 'Name' },
      { key: 'domain', label: 'Domain' },
      { key: 'site_base_url', label: 'Site URL', format: 'url' },
      { key: 'language', label: 'Language' },
      { key: 'role', label: 'Your Role' },
    ],
  },
  props: {
    text: Property.ShortText({ displayName: 'Name or Domain', required: true }),
  },
  async run({ auth, propsValue }) {
    const text = propsValue.text.trim().toLowerCase();
    const matches = ({ name, domain }: Project, test: (value: string) => boolean) =>
      [name, domain].some((value) => test(value.toLowerCase()));
    const isExact = (project: Project) => Number(matches(project, (value) => value === text));
    const projects = await listProjects(auth.secret_text);
    return projects
      .filter((project) => matches(project, (value) => value.includes(text)))
      .sort((a, b) => isExact(b) - isExact(a))
      .map(({ id, name, domain, site_base_url, language, role }) => ({
        id,
        name,
        domain,
        site_base_url,
        language,
        role,
      }));
  },
});
