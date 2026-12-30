import { withoutHeading, type Article, type Stored } from "@birchseek/receiver";
import { ValidationError, type CollectionSlug, type Payload, type Where } from "payload";

import { ID_FIELD } from "../fields.ts";
import { collectionConfig, findFields, type BirchSeekOptions } from "../options.ts";
import { matchLocale } from "./locale.ts";
import { copyToUploads } from "./media.ts";
import { articleValues, setPath } from "./values.ts";

type Entry = Record<string, unknown> & { id: number | string; _status?: "draft" | "published" | null };

/** Creates or updates the entry of an article. */
export async function storeArticle<Slug extends CollectionSlug>(
  payload: Payload,
  source: Article,
  options: BirchSeekOptions<Slug>,
): Promise<Stored> {
  const { collection, fields: paths, uploads, altField = "alt" } = options;
  const config = collectionConfig(payload, collection);
  const fields = findFields(config.flattenedFields, options as unknown as BirchSeekOptions);
  const hasDrafts = Boolean(config.versions?.drafts);
  const locale = matchLocale(source.locale, payload.config.localization);

  const find = async (where: Where): Promise<Entry | undefined> => {
    const { docs } = await payload.find({ collection, where, limit: 1, depth: 0, pagination: false, ...locale });
    return docs[0] as unknown as Entry | undefined;
  };
  const present = await find({ [ID_FIELD]: { equals: source.id } });
  // A person can have changes that are not published yet.
  const latest =
    present && hasDrafts
      ? ((await payload.findByID({ collection, id: present.id, draft: true, depth: 0, ...locale })) as unknown as Entry)
      : present;

  const trimmed = withoutHeading(source);
  const { article, files } = uploads
    ? await copyToUploads(payload, trimmed, uploads, altField)
    : { article: trimmed, files: new Map() };

  const data: Record<string, unknown> = present ? groupsOf(latest!, Object.values(paths)) : { [ID_FIELD]: source.id };
  if (!present) Object.assign(data, await options.values?.(source));
  for (const [path, value] of articleValues(article, files, fields, paths, !present)) setPath(data, path, value);
  if (paths.slug && !present) setPath(data, paths.slug, await freeSlug(paths.slug, article.slug, find));

  const save = async (status: "draft" | "published"): Promise<Entry> => {
    const draft = hasDrafts && status === "draft";
    const values = { ...data, ...(hasDrafts && { _status: status }) } as never;
    const saved = present
      ? await payload.update({ collection, id: present.id, data: values, draft, depth: 0, ...locale })
      : await payload.create({ collection, data: values, draft, depth: 0, ...locale });
    return saved as unknown as Entry;
  };
  const answer = (entry: Entry, status: Stored["status"]): Stored => ({
    id: entry.id,
    status,
    ...(options.url && { url: options.url(entry as never) }),
  });

  if (!hasDrafts) return answer(await save("published"), "published");
  if (present) {
    // The update joins changes that wait for a person, and does not publish them.
    const entry = await save(latest?._status === "published" ? "published" : "draft");
    return answer(entry, present._status === "published" ? "published" : "draft");
  }
  if (options.publish) {
    try {
      return answer(await save("published"), "published");
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      // A person can fill the required field and publish the draft.
      payload.logger.warn(`BirchSeek: "${article.title}" is saved as a draft, because Payload did not publish it. ${error.message}`);
    }
  }
  return answer(await save("draft"), "draft");
}

/** The present values of the groups that the paths go into, because Payload replaces a group as a whole. */
function groupsOf(entry: Entry, paths: (string | undefined)[]): Record<string, unknown> {
  const names = paths.flatMap((path) => (path?.includes(".") ? [path.split(".")[0]!] : []));
  return Object.fromEntries(names.filter((name) => entry[name]).map((name) => [name, entry[name]]));
}

async function freeSlug(path: string, slug: string, find: (where: Where) => Promise<unknown>): Promise<string> {
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? slug : `${slug}-${n}`;
    if (!(await find({ [path]: { equals: candidate } }))) return candidate;
  }
}
