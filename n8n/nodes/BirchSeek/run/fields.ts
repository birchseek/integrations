import type { INodeProperties } from 'n8n-workflow';

import { limitFields, on, projectField, simplifyField } from '../fields';

const PUBLISH = { gate: ['publish_approval'] };
const TOPIC = { gate: ['topic_approval'] };

export const runFields: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['run'] } },
		options: [
			{
				name: 'Approve Gate',
				value: 'approveGate',
				action: 'Approve a gate of a run',
				description: 'Approve the topic, the brief, the draft or the publishing of an article',
			},
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel a run',
				description:
					'Stop a run. BirchSeek does not return the credits of a run whose research started.',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a run',
				description: 'Get the status of a run and the one action that takes it further',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many runs',
				description: 'Get the runs of a project, newest first',
			},
			{
				name: 'Reject Gate',
				value: 'rejectGate',
				action: 'Reject a gate of a run',
				description:
					'Send the brief or the draft back with a note, or stop the run at another gate',
			},
			{
				name: 'Retry',
				value: 'retry',
				action: 'Retry a run',
				description: 'Start a failed run again at the step that failed',
			},
			{
				name: 'Start',
				value: 'start',
				action: 'Start a run',
				description: 'Start an article. BirchSeek charges credits for each article.',
			},
		],
		default: 'start',
	},

	projectField(on('run', ['start', 'getAll'])),
	{
		displayName: 'Write About',
		name: 'subject',
		type: 'options',
		default: 'topic',
		options: [
			{ name: 'A Topic', value: 'topic' },
			{ name: 'A Keyword From the List', value: 'keyword' },
			{
				name: 'A Keyword BirchSeek Finds',
				value: 'research',
				description: 'Does keyword research first, which also costs credits',
			},
		],
		displayOptions: on('run', ['start']),
	},
	{
		displayName: 'Topic',
		name: 'topic',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. crm for plumbers',
		displayOptions: on('run', ['start'], { subject: ['topic'] }),
	},
	{
		displayName: 'Keyword ID',
		name: 'opportunityId',
		type: 'string',
		default: '',
		required: true,
		description: 'The ID of a keyword from Keyword: Get Many',
		displayOptions: on('run', ['start'], { subject: ['keyword'] }),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: on('run', ['start']),
		options: [
			{
				displayName: 'AI Images',
				name: 'ai_images',
				type: 'boolean',
				default: true,
				description: 'Whether the article gets AI images',
			},
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				description:
					'A value that names this start, for example the ID of a row. A second start with the same key and fields returns the first run and costs nothing. By default, the node makes a key from the execution and the item.',
			},
			{
				displayName: 'Instructions',
				name: 'instructions',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				description: 'Instructions for this article only',
			},
			{
				displayName: 'Reference URL',
				name: 'reference_url',
				type: 'string',
				default: '',
				placeholder: 'e.g. https://example.com/guide',
				description: 'A page whose structure and tone the brief follows',
			},
			{
				displayName: 'Template ID',
				name: 'template_id',
				type: 'string',
				default: '',
				description: 'A content template to write to',
			},
			{
				displayName: 'Title',
				name: 'title_override',
				type: 'string',
				default: '',
				description: 'The title of the article. Needs a topic or a keyword.',
			},
		],
	},

	{
		displayName: 'Run ID',
		name: 'runId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 0199f0c8-1111-7000-8000-000000000003',
		displayOptions: on('run', ['get', 'approveGate', 'rejectGate', 'retry', 'cancel']),
	},
	{
		displayName: 'Gate',
		name: 'gate',
		type: 'options',
		default: 'brief_approval',
		description: 'The gate where the run waits. Run: Get returns it as next_action.gate.',
		options: [
			{ name: 'Brief', value: 'brief_approval' },
			{ name: 'Draft', value: 'draft_review' },
			{
				name: 'Publish',
				value: 'publish_approval',
				description: 'Approval puts the article on your site. The token needs the publish scope.',
			},
			{ name: 'Topic', value: 'topic_approval' },
		],
		displayOptions: on('run', ['approveGate', 'rejectGate']),
	},
	{
		displayName: 'Keyword ID',
		name: 'topicOpportunityId',
		type: 'string',
		default: '',
		required: true,
		description: 'The ID of the keyword to write about, from Keyword: Get Many',
		displayOptions: on('run', ['approveGate'], TOPIC),
	},
	projectField(on('run', ['approveGate'], PUBLISH)),
	{
		displayName: 'Connector Name or ID',
		name: 'connectorId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getConnectors', loadOptionsDependsOn: ['projectId'] },
		default: '',
		required: true,
		description:
			'Where to publish. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: on('run', ['approveGate'], PUBLISH),
	},
	{
		displayName: 'Options',
		name: 'publishOptions',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: on('run', ['approveGate'], PUBLISH),
		options: [
			{
				displayName: 'Publish Date',
				name: 'publishDate',
				type: 'dateTime',
				default: '',
				description:
					'A time in the future schedules the article. Without it, BirchSeek publishes now.',
			},
			{
				displayName: 'Slug',
				name: 'slug',
				type: 'string',
				default: '',
				description: 'A slug in place of the slug of the article',
			},
		],
	},
	{
		displayName: 'Note',
		name: 'note',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		description: 'What to change. Necessary for the brief and the draft.',
		displayOptions: on('run', ['rejectGate']),
	},

	...limitFields('run', ['getAll']),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: on('run', ['getAll']),
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'awaiting_approval',
				options: [
					{ name: 'Awaiting Approval', value: 'awaiting_approval' },
					{ name: 'Cancelled', value: 'cancelled' },
					{ name: 'Completed', value: 'completed' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'Paused', value: 'paused' },
					{ name: 'Review Required', value: 'review_required' },
					{ name: 'Running', value: 'running' },
				],
			},
		],
	},
	simplifyField('run', ['start', 'get', 'getAll', 'approveGate', 'rejectGate', 'retry', 'cancel']),
];
