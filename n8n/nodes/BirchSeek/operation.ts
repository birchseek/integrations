import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';

import { list } from './api';

/** Runs one operation for one input item. An array becomes one output item for each entry. */
export type Operation = (
	this: IExecuteFunctions,
	item: number,
) => Promise<IDataObject | IDataObject[]>;

/** The path segment of an ID field. */
export function idOf(context: IExecuteFunctions, field: string, item: number): string {
	return encodeURIComponent(String(context.getNodeParameter(field, item)).trim());
}

/** The items of a list operation, as its Return All and Limit fields say. */
export async function listed(
	context: IExecuteFunctions,
	item: number,
	path: string,
	key: string,
	filters: IDataObject = {},
): Promise<IDataObject[]> {
	const all = context.getNodeParameter('returnAll', item) as boolean;
	const limit = all ? undefined : (context.getNodeParameter('limit', item) as number);
	return await list.call(context, path, key, filters, limit);
}

export function pick(source: IDataObject, keys: string[]): IDataObject {
	return Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));
}
