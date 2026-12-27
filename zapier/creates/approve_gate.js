import { post } from '../client.js';
import { PROJECT } from '../fields.js';
import { describeRun, GATES, RUN_FIELDS, RUN_SAMPLE } from '../run.js';

const TOPIC_FIELDS = [
  {
    key: 'opportunity_id',
    label: 'Keyword',
    type: 'string',
    required: true,
    dynamic: 'keyword_list.id.name',
    helpText: 'The keyword to write about.',
  },
];

const PUBLISH_FIELDS = [
  {
    key: 'connector_id',
    label: 'Connector',
    type: 'string',
    required: true,
    dynamic: 'connector_list.id.name',
    helpText: 'Where to publish. The token needs the `publish` scope.',
  },
  {
    key: 'publish_date',
    label: 'Publish date',
    type: 'datetime',
    helpText: 'A time in the future schedules the article. Leave empty to publish now.',
  },
];

function gateFields(z, { inputData }) {
  if (inputData.gate === 'topic_approval') return TOPIC_FIELDS;
  if (inputData.gate === 'publish_approval') return PUBLISH_FIELDS;
  return [];
}

async function perform(z, { inputData }) {
  const { gate, run_id: runId } = inputData;
  // Only the fields of this gate: a person can fill them and then select another gate.
  const payload = Object.fromEntries(
    gateFields(z, { inputData })
      .map(({ key }) => [key, inputData[key]])
      .filter(([, value]) => value),
  );
  return describeRun(await post(z, `/runs/${runId}/gates/${gate}/approve`, { payload }));
}

export default {
  key: 'approve_gate',
  noun: 'Approval',
  display: {
    label: 'Approve Article Step',
    description: 'Approves the topic, brief, draft or publishing of an article that waits.',
  },
  operation: {
    inputFields: [
      PROJECT,
      {
        key: 'run_id',
        label: 'Run',
        type: 'string',
        required: true,
        dynamic: 'waiting_run_list.id.name',
        helpText: 'Map the Run ID from the trigger New Approval Request.',
      },
      {
        key: 'gate',
        label: 'Gate',
        type: 'string',
        required: true,
        choices: GATES,
        altersDynamicFields: true,
        helpText:
          'The step to approve. BirchSeek refuses a draft that is below its quality bar. The approval of Publish puts the article on your site.',
      },
      gateFields,
    ],
    perform,
    sample: RUN_SAMPLE,
    outputFields: RUN_FIELDS,
  },
};
