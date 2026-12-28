import { HttpError, httpClient, HttpMethod, QueryParams } from '@activepieces/pieces-common';

export const API_URL = 'https://api.birchseek.com/v1/api';

const PAGE_SIZE = '100';

type Request = {
  method: HttpMethod;
  path: string;
  query?: QueryParams;
  body?: object;
  headers?: Record<string, string>;
};

/** Fails with the API's own words, for example each failing check of a gate. */
async function send<T>(token: string, { path, ...request }: Request): Promise<T> {
  try {
    const { query: queryParams, body, headers, method } = request;
    const authorization = { Authorization: `Bearer ${token.trim()}` };
    const url = `${API_URL}${path}`;
    const response = await httpClient.sendRequest<T>({
      method,
      url,
      queryParams,
      body,
      headers: { ...headers, ...authorization },
    });
    return response.body;
  } catch (error) {
    if (error instanceof HttpError) throw new Error(explain(error));
    throw error;
  }
}

function explain({ response: { status, body } }: HttpError): string {
  if (status === 401) return 'The API token is not valid. Make a new token in BirchSeek and connect again.';
  const hasMessage = typeof body === 'object' && body !== null && 'message' in body;
  if (hasMessage && typeof body.message === 'string') return body.message;
  return `BirchSeek did not answer correctly (status ${status}). Try again later.`;
}

export function get<T>(token: string, path: string, query?: QueryParams): Promise<T> {
  return send<T>(token, { method: HttpMethod.GET, path, query });
}

export function post<T>(
  token: string,
  path: string,
  body: object,
  headers?: Record<string, string>,
): Promise<T> {
  return send<T>(token, { method: HttpMethod.POST, path, body, headers });
}

/** All items of a list that has pages. */
export async function getAll<K extends string, T>(
  token: string,
  path: string,
  key: K,
  query: QueryParams = {},
): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  do {
    const page: Record<K, T[]> & { next_cursor: string | null } = await get(token, path, {
      ...query,
      limit: PAGE_SIZE,
      ...(cursor && { cursor }),
    });
    items.push(...page[key]);
    cursor = page.next_cursor;
  } while (cursor);
  return items;
}
