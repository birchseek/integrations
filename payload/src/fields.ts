import type { Field, UIField } from "payload";

import type { BirchSeekOptions, FieldPaths } from "./options.ts";

/** Keeps the id of the BirchSeek article, so that an update finds its entry. */
export const ID_FIELD = "birchseekId";

export const idField: Field = {
  name: ID_FIELD,
  type: "text",
  index: true,
  admin: { hidden: true, disableBulkEdit: true, disableListColumn: true, disableListFilter: true },
  // A copy is an entry of its own.
  hooks: { beforeDuplicate: [() => null] },
};

/** The props that the server gives to the SEO check. */
export interface SeoCheckProps {
  paths: FieldPaths;
  altField: string;
  titleSuffix?: string;
  titleIsHeading?: boolean;
}

export function checkField({ fields, altField = "alt", seoCheck }: BirchSeekOptions): UIField {
  const clientProps: SeoCheckProps = { paths: fields, altField, ...(seoCheck || {}) };
  return {
    name: "birchseekCheck",
    type: "ui",
    label: "SEO check",
    admin: {
      position: "sidebar",
      disableBulkEdit: true,
      disableListColumn: true,
      components: { Field: { path: "@birchseek/payload-plugin/client#SeoCheck", clientProps } },
    },
  };
}
