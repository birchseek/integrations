import { withoutHeading, type Article, type Stored } from "@birchseek/receiver";
import type { Core, UID } from "@strapi/strapi";

import { problem, ROLE_NAMES, type Settings } from "../../../shared/settings.ts";
import { componentAttributes, listContentTypes, seoAttribute, type Attributes } from "../content-types.ts";
import { findEntry, rememberEntry } from "./entries.ts";
import { KEPT, matchLocale, seoValues, valueFor } from "./map.ts";
import { copyToLibrary } from "./media.ts";

type Entry = Record<string, unknown> & { documentId: string };

/** Creates or updates the entry of an article. `note` says why a new entry is not published. */
export async function storeArticle(
  strapi: Core.Strapi,
  source: Article,
  settings: Settings,
): Promise<{ stored: Stored; note?: string }> {
  const wrong = problem(settings, listContentTypes(strapi));
  if (wrong) throw new Error(wrong);
  if (!settings.contentType) throw new Error("Choose a content type in Settings > BirchSeek.");

  const uid = settings.contentType as UID.CollectionType;
  const documents = strapi.documents(uid);
  const contentType = strapi.contentType(uid);
  const attributes = contentType.attributes as unknown as Attributes;
  const hasDrafts = contentType.options?.draftAndPublish === true;
  const locale = await localeFor(strapi, contentType, source.locale);

  const known = await findEntry(strapi, source.id, uid);
  const seo = seoAttribute(strapi, attributes);
  const present = known
    ? ((await documents.findOne({
        documentId: known,
        locale,
        ...(seo && { populate: { [seo]: { populate: "*" } } }),
      } as never)) as Entry | null)
    : null;

  const { article, files } = await copyToLibrary(strapi, withoutHeading(source));
  const data: Record<string, unknown> = {};
  for (const role of ROLE_NAMES) {
    const name = settings.fields[role];
    if (!name || (present && KEPT.includes(role))) continue;
    data[name] = valueFor(role, { name, ...attributes[name]! }, article, files);
  }
  const { slug } = settings.fields;
  if (slug && !present) data[slug] = await freeSlug(documents, slug, article.slug, locale);
  if (seo) {
    const parts = componentAttributes(strapi, attributes[seo]!.component!);
    data[seo] = { ...keepComponent(present?.[seo], parts), ...seoValues(parts, article, files) };
  }

  let entry: Entry;
  let live = !hasDrafts;
  let note: string | undefined;
  if (present) {
    live ||= Boolean(await documents.findOne({ documentId: present.documentId, locale, status: "published" } as never));
    entry = (await documents.update({ documentId: present.documentId, locale, data } as never)) as unknown as Entry;
    if (hasDrafts && live) await documents.publish({ documentId: entry.documentId, locale } as never);
  } else {
    entry = (await documents.create({ locale, data } as never)) as unknown as Entry;
    await rememberEntry(strapi, { articleId: source.id, contentType: uid, entryId: entry.documentId });
    if (hasDrafts && settings.publish) {
      try {
        await documents.publish({ documentId: entry.documentId, locale } as never);
        live = true;
      } catch (error) {
        // A required field that BirchSeek does not fill. A person can complete the draft.
        note = `Saved as a draft, because Strapi did not publish it: ${(error as Error).message}`;
      }
    }
  }

  const address = String((slug && (present?.[slug] ?? data[slug])) || article.slug);
  return {
    note,
    stored: {
      id: entry.documentId,
      status: live ? "published" : "draft",
      ...(settings.urlTemplate && { url: settings.urlTemplate.replace("{slug}", encodeURIComponent(address)) }),
    },
  };
}

async function localeFor(
  strapi: Core.Strapi,
  contentType: { pluginOptions?: unknown },
  wanted: string | null | undefined,
): Promise<string | undefined> {
  const options = contentType.pluginOptions as { i18n?: { localized?: boolean } } | undefined;
  if (!options?.i18n?.localized || !strapi.plugin("i18n")) return undefined;
  const locales = (await strapi.plugin("i18n").service("locales").find()) as { code: string }[];
  return matchLocale(wanted, locales.map(({ code }) => code));
}

/** The fields of the SEO component that a person filled stay, without the ids of the old copy. */
function keepComponent(value: unknown, attributes: Attributes): Record<string, unknown> {
  if (typeof value !== "object" || value === null) return {};
  const old = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(attributes)
      .filter((name) => attributes[name]!.type !== "component" && old[name] != null)
      .map((name) => {
        const field = old[name];
        const id = (file: unknown) => (file as { id: number }).id;
        return [name, attributes[name]!.type === "media" ? (Array.isArray(field) ? field.map(id) : id(field)) : field];
      }),
  );
}

async function freeSlug(
  documents: { findFirst: (query: never) => Promise<unknown> },
  field: string,
  slug: string,
  locale: string | undefined,
): Promise<string> {
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? slug : `${slug}-${n}`;
    if (!(await documents.findFirst({ filters: { [field]: candidate }, locale } as never))) return candidate;
  }
}
