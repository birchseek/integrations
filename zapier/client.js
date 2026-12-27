const API = 'https://api.birchseek.com/v1/api';

export function authorize(request, z, bundle) {
  if (bundle.authData.api_token) {
    request.headers.Authorization = `Bearer ${bundle.authData.api_token.trim()}`;
  }
  return request;
}

/** Stops the Zap with the API's own words, for example each failing check of a gate. */
export function refuse(response, z) {
  if (response.status < 400) return response;
  if (response.status === 401) {
    throw new z.errors.Error(
      'The API token is not valid. Make a new token in BirchSeek and reconnect the account.',
      'AuthenticationError',
      401,
    );
  }
  const { error, message } = response.data ?? {};
  if (response.status === 429) {
    const seconds = Number(response.getHeader('retry-after')) || 60;
    throw new z.errors.ThrottledError(message ?? 'BirchSeek gets too many requests.', seconds);
  }
  throw new z.errors.Error(
    message ?? 'BirchSeek did not answer correctly.',
    error ?? 'ServerError',
    response.status,
  );
}

export async function get(z, path, params = {}) {
  return (await z.request({ url: `${API}${path}`, params })).data;
}

export async function post(z, path, body, headers = {}) {
  return (await z.request({ method: 'POST', url: `${API}${path}`, body, headers })).data;
}

/** All items of a list that has pages. */
export async function getAll(z, path, key, params) {
  const items = [];
  let cursor;
  do {
    const page = await get(z, path, { ...params, limit: 100, ...(cursor && { cursor }) });
    items.push(...page[key]);
    cursor = page.next_cursor;
  } while (cursor);
  return items;
}
