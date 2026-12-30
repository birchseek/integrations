import { jsonLd, withoutHeading, type Article, type Stored } from "@birchseek/receiver";
import { copyImages, type RemoteImage } from "@birchseek/receiver/images";
import type { SanityClient } from "@sanity/client";

import { valueAt, type Part } from "../fields.ts";
import type { SanityReceiverOptions } from "./create-receiver.ts";
import { toPortableText } from "./portable-text.ts";

/** The parts that a person can change. An update leaves them as they are. */
const KEPT: readonly Part[] = ["slug", "author", "tags", "date"];
const SOURCE = "birchseek";

type Document = Record<string, unknown> & { _id: string; _type: string };

/** Creates or updates the document of an article. Its id has the id of the article. */
export async function storeArticle(client: SanityClient, source: Article, options: SanityReceiverOptions): Promise<Stored> {
  const { type, fields } = options;
  const id = `birchseek-${source.id}`;
  const draftId = `drafts.${id}`;
  const [published, draft] = (await client.getDocuments([id, draftId])) as (Document | null)[];
  const present = draft ?? published;

  const { article, assets } = await copyToAssets(client, withoutHeading(source));
  const values = Object.entries(partsOf(article, assets, options)).flatMap(([part, value]) => {
    const path = fields[part as Part];
    // An article without this part leaves the field as it is.
    return path && value !== undefined && !(present && KEPT.includes(part as Part)) ? [[path, value] as const] : [];
  });

  let saved: Document;
  if (present) {
    // The update joins a draft that waits for a person, and does not publish it.
    saved = (await client
      .patch(present._id)
      .setIfMissing(parentsOf(values.map(([path]) => path)))
      .set(Object.fromEntries(values))
      .commit()) as Document;
  } else {
    const document: Document = { _id: options.publish ? id : draftId, _type: type, ...(await options.values?.(source)) };
    for (const [path, value] of values) setPath(document, path, value);
    if (fields.slug) setPath(document, fields.slug, { _type: "slug", current: await freeSlug(client, type, fields.slug, article.slug) });
    saved = (await client.create(document)) as Document;
  }
  return {
    id,
    status: published || saved._id === id ? "published" : "draft",
    ...(options.url && { url: options.url(saved) }),
  };
}

function partsOf(
  article: Article,
  assets: ReadonlyMap<string, string>,
  { bodyFormat, altField = "alt", tableType }: SanityReceiverOptions,
): Partial<Record<Part, unknown>> {
  const imageOf = (src: string, alt: string) => {
    const asset = assets.get(src);
    return asset
      ? { _type: "image", asset: { _type: "reference", _ref: asset }, ...(altField && alt && { [altField]: alt }) }
      : undefined;
  };
  const cover = article.featured_image ? imageOf(article.featured_image.url, article.featured_image.alt) : undefined;
  return {
    title: article.title,
    body: bodyFormat === "markdown" ? article.markdown : toPortableText(article.html, { imageOf, tableType }),
    excerpt: article.excerpt ?? article.meta.description ?? undefined,
    cover,
    keyword: article.keyword ?? undefined,
    tags: article.tags,
    author: article.author,
    date: article.published_at ?? `${article.publish_date}T00:00:00.000Z`,
    metaTitle: article.meta.title,
    metaDescription: article.meta.description ?? undefined,
    metaImage: cover,
    schema: jsonLd(article) ?? undefined,
  };
}

/** Uploads the images of an article. `assets` has the id of each asset by its new address. */
async function copyToAssets(client: SanityClient, article: Article) {
  const assets = new Map<string, string>();
  const copy = await copyImages(article, async (image) => {
    const asset = (await findAsset(client, image.key)) ?? (await upload(client, image));
    if (!asset) return null;
    assets.set(asset.url, asset._id);
    return asset.url;
  });
  return { article: copy, assets };
}

interface Asset {
  _id: string;
  url: string;
}

const findAsset = (client: SanityClient, key: string) =>
  client.fetch<Asset | null>(
    `*[_type == "sanity.imageAsset" && source.name == $name && source.id == $key][0]{_id, url}`,
    { name: SOURCE, key },
  );

async function upload(client: SanityClient, image: RemoteImage): Promise<Asset | null> {
  const file = await image.load();
  if (!file) return null;
  return client.assets.upload("image", new Blob([file.bytes], { type: file.mime }), {
    filename: `${image.key}.${file.extension}`,
    contentType: file.mime,
    source: { name: SOURCE, id: image.key, url: image.url },
  });
}

/** `path` comes from the options of the project, so it is safe in a query. */
async function freeSlug(client: SanityClient, type: string, path: string, slug: string): Promise<string> {
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? slug : `${slug}-${n}`;
    const used = await client.fetch<number>(`count(*[_type == $type && ${path}.current == $candidate])`, { type, candidate });
    if (used === 0) return candidate;
  }
}

/** The objects that must exist before a value goes into them. */
function parentsOf(paths: string[]): Record<string, object> {
  const parents = paths.flatMap((path) => {
    const names = path.split(".").slice(0, -1);
    return names.map((_, i) => names.slice(0, i + 1).join("."));
  });
  return Object.fromEntries([...new Set(parents)].map((path) => [path, {}]));
}

function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const names = path.split(".");
  const last = names.pop()!;
  let parent = target;
  for (const name of names) {
    const present = valueAt(parent, name);
    parent = parent[name] = typeof present === "object" && present !== null ? { ...present } : {};
  }
  parent[last] = value;
}
