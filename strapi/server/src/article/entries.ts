import type { Core } from "@strapi/strapi";

const ENTRY = "plugin::birchseek.entry";

/** Remembers which entry belongs to which article, so that the content type needs no extra field. */
export const entrySchema = {
  kind: "collectionType",
  collectionName: "birchseek_entries",
  info: { singularName: "entry", pluralName: "entries", displayName: "BirchSeek entry" },
  options: { draftAndPublish: false },
  pluginOptions: {
    "content-manager": { visible: false },
    "content-type-builder": { visible: false },
  },
  attributes: {
    articleId: { type: "string", required: true },
    contentType: { type: "string", required: true },
    entryId: { type: "string", required: true },
  },
} as const;

export interface EntryLink {
  articleId: string;
  contentType: string;
  entryId: string;
}

export async function findEntry(
  strapi: Core.Strapi,
  articleId: string,
  contentType: string,
): Promise<string | null> {
  const link = (await strapi.db.query(ENTRY).findOne({ where: { articleId, contentType } })) as EntryLink | null;
  return link?.entryId ?? null;
}

export async function rememberEntry(strapi: Core.Strapi, link: EntryLink): Promise<void> {
  const { articleId, contentType } = link;
  await strapi.db.query(ENTRY).deleteMany({ where: { articleId, contentType } });
  await strapi.db.query(ENTRY).create({ data: link });
}
