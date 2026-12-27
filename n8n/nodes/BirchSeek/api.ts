import {
	NodeApiError,
	type IDataObject,
	type IExecuteFunctions,
	type IHttpRequestMethods,
	type ILoadOptionsFunctions,
	type JsonObject,
} from 'n8n-workflow';

const BASE_URL = 'https://api.birchseek.com/v1/api';
const PAGE_SIZE = 100;

interface RequestParts {
	body?: IDataObject;
	qs?: IDataObject;
	headers?: IDataObject;
}

export async function request(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	path: string,
	{ body, qs, headers }: RequestParts = {},
): Promise<IDataObject> {
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'birchSeekApi', {
			method,
			url: `${BASE_URL}${path}`,
			json: true,
			body,
			qs,
			headers,
		})) as IDataObject;
	} catch (error) {
		const failure = new NodeApiError(this.getNode(), error as JsonObject);
		const refused = refusal(error);
		if (refused) {
			// Set here, because n8n ignores the options for an error that it wrapped before.
			failure.message = refused.message;
			failure.description = `Error code: ${refused.error}`;
		}
		throw failure;
	}
}

/** The items of a list. Without a limit, all pages. */
export async function list(
	this: IExecuteFunctions,
	path: string,
	key: string,
	qs: IDataObject,
	limit = Infinity,
): Promise<IDataObject[]> {
	const items: IDataObject[] = [];
	let cursor: string | undefined;
	do {
		const page = await request.call(this, 'GET', path, {
			qs: { ...qs, cursor, limit: Math.min(PAGE_SIZE, limit - items.length) },
		});
		items.push(...(page[key] as IDataObject[]));
		cursor = (page.next_cursor as string | null) ?? undefined;
	} while (cursor && items.length < limit);
	return items;
}

/** The API's own words for a refusal, for example each failing check of a gate. */
function refusal(error: unknown): { error: string; message: string } | undefined {
	const { response, context } = error as {
		response?: { data?: unknown };
		context?: { data?: unknown };
	};
	const data = (response?.data ?? context?.data) as
		| { error?: string; message?: string }
		| undefined;
	return data?.error && data.message ? { error: data.error, message: data.message } : undefined;
}
