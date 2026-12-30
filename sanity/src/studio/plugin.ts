import { SearchIcon } from "@sanity/icons/Search";
import { createElement, lazy, Suspense } from "react";
import { defineDocumentInspector, definePlugin, type DocumentInspectorProps } from "sanity";

import type { FieldPaths } from "../fields.ts";

/** The checks are large, so they load when a person opens the panel. */
const SeoInspector = lazy(() => import("./SeoInspector.tsx"));

export interface CheckedType {
  /** The name of the document type. */
  type: string;
  fields: FieldPaths;
  /** Text that your site adds to each title, for example ` | Acme`. It counts toward the width. */
  titleSuffix?: string;
  /** `false` when the text has its own h1. */
  titleIsHeading?: boolean;
  /** The field of an image with its alt text. The default is `alt`. */
  altField?: string;
}

export interface SeoCheckOptions {
  documents: CheckedType[];
}

/** Adds the panel "SEO check" to the document types that you name. */
export const seoCheck = definePlugin<SeoCheckOptions>(({ documents }) => ({
  name: "birchseek-seo-check",
  document: {
    inspectors: (present, { documentType }) => {
      const checked = documents.find(({ type }) => type === documentType);
      if (!checked) return present;
      const inspector = defineDocumentInspector({
        name: "birchseek-seo-check",
        useMenuItem: () => ({ title: "SEO check", icon: SearchIcon, showAsAction: true }),
        component: (props: DocumentInspectorProps) =>
          createElement(Suspense, { fallback: null }, createElement(SeoInspector, { ...props, checked })),
      });
      return [...present, inspector];
    },
  },
}));
