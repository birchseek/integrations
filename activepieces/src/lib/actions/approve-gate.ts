import { createAction, type DynamicPropsValue, Property } from '@activepieces/pieces-framework';

import { birchseekAuth } from '../common/auth';
import { post } from '../common/client';
import { connectorOptions, keywordOptions, projectId, waitingRunId } from '../common/props';
import { describeRun, GATE_OPTIONS, RUN_FIELDS, RunAnswer } from '../common/run';

/** The fields that each gate takes. A person can fill them and then select another gate. */
const GATE_FIELDS: Record<string, string[]> = {
  topic_approval: ['opportunity_id'],
  publish_approval: ['connector_id', 'publish_date'],
};

export const approveGate = createAction({
  auth: birchseekAuth,
  name: 'approve_gate',
  displayName: 'Approve Article Step',
  description: 'Approves the topic, brief, draft or publishing of an article that waits.',
  aiMetadata: {
    description:
      'Approves the gate at which a BirchSeek run waits: topic, brief, draft or publish. The approval of publish puts the article on the live site. BirchSeek refuses a draft below its quality bar and names each failing check. Take run ID and gate from the trigger New Approval Request.',
    idempotent: false,
  },
  outputSchema: { fields: RUN_FIELDS },
  props: {
    project_id: projectId,
    run_id: waitingRunId,
    gate: Property.StaticDropdown({
      displayName: 'Gate',
      description:
        'The step to approve. BirchSeek refuses a draft that is below its quality bar. The approval of Publish puts the article on your site.',
      required: true,
      options: { options: GATE_OPTIONS },
    }),
    details: Property.DynamicProperties({
      auth: birchseekAuth,
      displayName: 'Details',
      required: false,
      refreshers: ['project_id', 'gate'],
      props: async ({ auth, project_id, gate }): Promise<DynamicPropsValue> => {
        // The framework types each refresher as the value of a dynamic property.
        const project: unknown = project_id;
        const selected: unknown = gate;
        if (!auth || typeof project !== 'string') return {};
        if (selected === 'topic_approval') {
          return {
            opportunity_id: Property.StaticDropdown({
              displayName: 'Keyword',
              description: 'The keyword to write about.',
              required: true,
              options: { options: await keywordOptions(auth.secret_text, project) },
            }),
          };
        }
        if (selected === 'publish_approval') {
          return {
            connector_id: Property.StaticDropdown({
              displayName: 'Connector',
              description: 'Where to publish. The token needs the publish scope.',
              required: true,
              options: { options: await connectorOptions(auth.secret_text, project) },
            }),
            publish_date: Property.DateTime({
              displayName: 'Publish Date',
              description: 'A time in the future schedules the article. Leave empty to publish now.',
              required: false,
            }),
          };
        }
        return {};
      },
    }),
  },
  async run({ auth, propsValue: { run_id: run, gate, details } }) {
    const fields = (GATE_FIELDS[gate] ?? []).map((key) => [key, details?.[key]] as const);
    const payload = Object.fromEntries(fields.filter(([, value]) => value));
    return describeRun(await post<RunAnswer>(auth.secret_text, `/runs/${run}/gates/${gate}/approve`, { payload }));
  },
});
