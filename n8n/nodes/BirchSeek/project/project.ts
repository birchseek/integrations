import type { IDataObject, INodeProperties } from 'n8n-workflow';

import { request } from '../api';
import { on, projectField } from '../fields';
import { idOf, type Operation } from '../operation';

export const projectFields: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['project'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a project',
				description: 'Get the settings, connectors, credits and run limit of a project',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many projects',
				description: 'Get the projects that the token can reach',
			},
		],
		default: 'getAll',
	},
	projectField(on('project', ['get'])),
];

export const projectOperations: Record<string, Operation> = {
	async get(item) {
		return await request.call(this, 'GET', `/projects/${idOf(this, 'projectId', item)}`);
	},
	async getAll() {
		return (await request.call(this, 'GET', '/projects')).projects as IDataObject[];
	},
};
