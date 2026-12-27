import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type ILoadOptionsFunctions,
	type INodeExecutionData,
	type INodePropertyOptions,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

import { request } from './api';
import { articleFields, articleOperations } from './article/article';
import { keywordFields, keywordOperations } from './keyword/keyword';
import type { Operation } from './operation';
import { projectFields, projectOperations } from './project/project';
import { runFields } from './run/fields';
import { runOperations } from './run/operations';

const OPERATIONS: Record<string, Record<string, Operation>> = {
	article: articleOperations,
	keyword: keywordOperations,
	project: projectOperations,
	run: runOperations,
};

export class BirchSeek implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'BirchSeek',
		name: 'birchSeek',
		icon: { light: 'file:../../icons/birchseek.svg', dark: 'file:../../icons/birchseek.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
		description: 'Start SEO articles, approve them and read their claims and results',
		defaults: { name: 'BirchSeek' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'birchSeekApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Article', value: 'article' },
					{ name: 'Keyword', value: 'keyword' },
					{ name: 'Project', value: 'project' },
					{ name: 'Run', value: 'run', description: 'The production of one article' },
				],
				default: 'run',
			},
			...articleFields,
			...keywordFields,
			...projectFields,
			...runFields,
		],
	};

	methods = {
		loadOptions: {
			async getProjects(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const { projects } = await request.call(this, 'GET', '/projects');
				return (projects as IDataObject[]).map(({ id, name, domain }) => ({
					name: `${name} (${domain})`,
					value: String(id),
				}));
			},
			async getConnectors(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const project = this.getCurrentNodeParameter('projectId') as string | undefined;
				if (!project) return [];
				const path = `/projects/${encodeURIComponent(project)}/connectors`;
				const { connectors } = await request.call(this, 'GET', path);
				// The publish gate refuses a connector whose last test failed.
				return (connectors as IDataObject[])
					.filter(({ status }) => status === 'ok')
					.map(({ id, name, type }) => ({ name: `${name} (${type})`, value: String(id) }));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		const run = OPERATIONS[resource][operation];

		const output: INodeExecutionData[] = [];
		for (let item = 0; item < this.getInputData().length; item++) {
			try {
				const result = this.helpers.returnJsonArray(await run.call(this, item));
				output.push(...this.helpers.constructExecutionMetaData(result, { itemData: { item } }));
			} catch (error) {
				if (!this.continueOnFail()) {
					throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: item });
				}
				output.push({ json: { error: (error as Error).message }, pairedItem: { item } });
			}
		}
		return [output];
	}
}
