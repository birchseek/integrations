import type { IDataObject, INodeProperties } from 'n8n-workflow';

import { request } from '../api';
import { limitFields, on, projectField, simplifyField } from '../fields';
import { idOf, listed, pick, type Operation } from '../operation';
import { toDay } from '../time';

const SUMMARY = [
	'id',
	'title',
	'primary_keyword',
	'slug',
	'state',
	'pipeline_run_id',
	'published_at',
	'published_url',
	'created_at',
];

const DETAIL = [
	'id',
	'title',
	'primary_keyword',
	'slug',
	'status',
	'meta_title',
	'meta_description',
	'published_at',
	'published_url',
];

export const articleFields: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['article'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get an article',
				description: 'Get the details of an article, with or without its text',
			},
			{
				name: 'Get Claims',
				value: 'getClaims',
				action: 'Get the claims of an article',
				description: 'Get each factual claim with its source and the result of its check',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many articles',
				description: 'Get the articles of a project, newest first',
			},
			{
				name: 'Get Results',
				value: 'getResults',
				action: 'Get the search results of an article',
				description:
					'Get clicks, impressions and position from Google Search Console for the 28 days after the text went live',
			},
		],
		default: 'getAll',
	},
	projectField(on('article', ['getAll'])),
	{
		displayName: 'Article ID',
		name: 'articleId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 0199f0c8-1111-7000-8000-000000000002',
		displayOptions: on('article', ['get', 'getClaims', 'getResults']),
	},
	{
		displayName: 'Include Text',
		name: 'includeBody',
		type: 'boolean',
		default: true,
		description:
			'Whether to add the text of the article as Markdown and HTML. BirchSeek adds images, video and the source list when it publishes the article.',
		displayOptions: on('article', ['get']),
	},
	...limitFields('article', ['getAll']),
	simplifyField('article', ['get', 'getAll']),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: on('article', ['getAll']),
		options: [
			{
				displayName: 'Date',
				name: 'date_field',
				type: 'options',
				default: 'published',
				description: 'The date that From and To use',
				options: [
					{ name: 'Created', value: 'created' },
					{ name: 'Published', value: 'published' },
					{ name: 'Scheduled', value: 'scheduled' },
				],
			},
			{
				displayName: 'From',
				name: 'from',
				type: 'dateTime',
				default: '',
				description: 'The first day, in UTC',
			},
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				description: 'Text in the title, keyword or slug',
			},
			{
				displayName: 'State',
				name: 'status',
				type: 'options',
				default: 'published',
				options: [
					{ name: 'Archived', value: 'archived' },
					{ name: 'Draft', value: 'draft' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'Handed Off', value: 'handed_off' },
					{ name: 'Published', value: 'published' },
					{ name: 'Scheduled', value: 'scheduled' },
				],
			},
			{
				displayName: 'To',
				name: 'to',
				type: 'dateTime',
				default: '',
				description: 'The last day, in UTC',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'claimFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: on('article', ['getClaims']),
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'verified',
				options: [
					{ name: 'Cut', value: 'cut' },
					{ name: 'Fetch Failed', value: 'fetch_failed' },
					{ name: 'Pending', value: 'pending' },
					{ name: 'Quote Not Found', value: 'quote_not_found' },
					{ name: 'Stale', value: 'stale', description: 'Its sentence is no longer in the text' },
					{ name: 'Verified', value: 'verified' },
				],
			},
		],
	},
];

export const articleOperations: Record<string, Operation> = {
	async get(item) {
		const includeBody = this.getNodeParameter('includeBody', item) as boolean;
		const answer = await request.call(this, 'GET', `/articles/${idOf(this, 'articleId', item)}`, {
			qs: { include_body: includeBody },
		});
		if (!this.getNodeParameter('simplify', item)) return answer;
		return { ...pick(answer.article as IDataObject, DETAIL), ...(answer.body as IDataObject) };
	},
	async getAll(item) {
		const { from, to, ...filters } = this.getNodeParameter('filters', item) as IDataObject;
		if (from) filters.from = toDay(String(from));
		if (to) filters.to = toDay(String(to));
		const path = `/projects/${idOf(this, 'projectId', item)}/articles`;
		const articles = await listed(this, item, path, 'articles', filters);
		if (!this.getNodeParameter('simplify', item)) return articles;
		return articles.map((article) => pick(article, SUMMARY));
	},
	async getClaims(item) {
		const path = `/articles/${idOf(this, 'articleId', item)}/claims`;
		const qs = this.getNodeParameter('claimFilters', item) as IDataObject;
		return (await request.call(this, 'GET', path, { qs })).claims as IDataObject[];
	},
	async getResults(item) {
		const path = `/articles/${idOf(this, 'articleId', item)}/results`;
		return (await request.call(this, 'GET', path)).results as IDataObject[];
	},
};
