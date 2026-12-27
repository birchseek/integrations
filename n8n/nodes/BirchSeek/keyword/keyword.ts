import { NodeOperationError, type IDataObject, type INodeProperties } from 'n8n-workflow';

import { request } from '../api';
import { limitFields, on, projectField } from '../fields';
import { idOf, listed, type Operation } from '../operation';

const MAX_PHRASES = 500;

export const keywordFields: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['keyword'] } },
		options: [
			{
				name: 'Add',
				value: 'add',
				action: 'Add keywords',
				description:
					'Add keywords to the list of a project. BirchSeek charges 1 credit for each started 50 new keywords.',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many keywords',
				description: 'Get the keywords of a project, best first',
			},
		],
		default: 'getAll',
	},
	projectField(on('keyword', ['add', 'getAll'])),
	{
		displayName: 'Keywords',
		name: 'phrases',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		placeholder: 'e.g. crm for plumbers',
		description:
			'One keyword on each line, or an array from an expression. At most 500. Keywords that are in the list are skipped and cost nothing.',
		displayOptions: on('keyword', ['add']),
	},
	...limitFields('keyword', ['getAll']),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: on('keyword', ['getAll']),
		options: [
			{
				displayName: 'Kind',
				name: 'kind',
				type: 'options',
				default: 'quick_win',
				description: 'How the keyword was found',
				options: [
					{ name: 'Cluster Sibling', value: 'cluster_sibling' },
					{ name: 'Gap', value: 'gap' },
					{ name: 'Quick Win', value: 'quick_win' },
					{ name: 'Seed', value: 'seed' },
				],
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'suggested',
				options: [
					{ name: 'Approved', value: 'approved' },
					{ name: 'Rejected', value: 'rejected' },
					{ name: 'Suggested', value: 'suggested' },
					{ name: 'Used', value: 'used', description: 'An article has it' },
				],
			},
		],
	},
];

export const keywordOperations: Record<string, Operation> = {
	async add(item) {
		const phrases = toPhrases(this.getNodeParameter('phrases', item));
		if (phrases.length === 0 || phrases.length > MAX_PHRASES) {
			throw new NodeOperationError(this.getNode(), `Enter 1 to ${MAX_PHRASES} keywords`, {
				itemIndex: item,
			});
		}
		const path = `/projects/${idOf(this, 'projectId', item)}/keywords`;
		return await request.call(this, 'POST', path, { body: { phrases } });
	},
	async getAll(item) {
		const path = `/projects/${idOf(this, 'projectId', item)}/keywords`;
		const filters = this.getNodeParameter('filters', item) as IDataObject;
		return await listed(this, item, path, 'opportunities', filters);
	},
};

export function toPhrases(value: unknown): string[] {
	const entries = Array.isArray(value) ? value : String(value).split('\n');
	return entries.map((entry) => String(entry).trim()).filter(Boolean);
}
