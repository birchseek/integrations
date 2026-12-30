import path from "node:path";
import { fileURLToPath } from "node:url";

import { birchseek } from "@birchseek/payload-plugin";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { BlocksFeature, EXPERIMENTAL_TableFeature, lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";

const folder = path.dirname(fileURLToPath(import.meta.url));
const secret = process.env.BIRCHSEEK_SECRET ?? "whsec_payload_test";
/** `plain` is a collection without drafts, tables or images, with a Markdown body. */
const plain = process.env.CASE === "plain";

export default buildConfig({
  secret: "a-secret-of-the-test-app",
  admin: { user: "users", importMap: { baseDir: folder }, autoLogin: { email: "admin@example.com", password: "northfield-desk" } },
  telemetry: false,
  // Each case has its own database.
  db: process.env.POSTGRES
    ? postgresAdapter({ pool: { connectionString: `${process.env.POSTGRES}/${process.env.CASE}` }, push: true })
    : sqliteAdapter({ client: { url: `file:${path.resolve(folder, `../${process.env.CASE}.db`)}` }, push: true }),
  sharp,
  localization: plain ? false : { locales: ["en", "de"], defaultLocale: "en" },
  collections: [
    { slug: "users", auth: true, fields: [] },
    { slug: "media", upload: { staticDir: path.resolve(folder, "../media") }, access: { read: () => true }, fields: [{ name: "alt", type: "text", required: true }] },
    { slug: "categories", access: { read: () => true }, fields: [{ name: "name", type: "text" }] },
    {
      slug: "posts",
      access: { read: () => true },
      admin: { useAsTitle: "title" },
      versions: { drafts: { autosave: true } },
      fields: [
        { name: "title", type: "text", required: true, localized: true },
        { name: "slug", type: "text", unique: true, index: true },
        { name: "summary", type: "textarea", localized: true },
        { name: "hero", type: "upload", relationTo: "media" },
        {
          name: "content",
          type: "richText",
          localized: true,
          editor: lexicalEditor({
            features: ({ defaultFeatures }) => [...defaultFeatures, EXPERIMENTAL_TableFeature(), BlocksFeature({ blocks: [] })],
          }),
        },
        { name: "tags", type: "text", hasMany: true },
        { name: "category", type: "text", required: true },
        {
          type: "tabs",
          tabs: [
            {
              name: "meta",
              fields: [
                { name: "title", type: "text" },
                { name: "description", type: "textarea" },
                { name: "image", type: "upload", relationTo: "media" },
                { name: "note", type: "text" },
              ],
            },
          ],
        },
        { name: "schema", type: "json" },
        { name: "publishedOn", type: "date" },
      ],
    },
    {
      slug: "notes",
      access: { read: () => true },
      fields: [
        { name: "title", type: "text", required: true },
        { name: "body", type: "textarea" },
        { name: "slug", type: "text" },
        { name: "tags", type: "text" },
      ],
    },
  ],
  editor: lexicalEditor(),
  plugins: [
    plain
      ? birchseek({ collection: "notes", secret, fields: { title: "title", body: "body", slug: "slug", tags: "tags" } })
      : birchseek({
          collection: "posts",
          secret,
          uploads: "media",
          publish: process.env.PUBLISH === "1",
          url: (post) => `${process.env.SITE}/blog/${(post as { slug?: string }).slug}`,
          values: () => (process.env.PUBLISH === "1" ? { category: "Guides" } : {}),
          fields: {
            title: "title",
            body: "content",
            slug: "slug",
            excerpt: "summary",
            cover: "hero",
            tags: "tags",
            date: "publishedOn",
            metaTitle: "meta.title",
            metaDescription: "meta.description",
            metaImage: "meta.image",
            schema: "schema",
          },
        }),
  ],
});
