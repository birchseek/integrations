import type { Entry } from "../../shared/report.ts";
import { readBody, type Project } from "./body.ts";
import type { Field, FieldMap } from "./fields.ts";

/** The value of a field in the language that is open. */
export function valueOf(values: Record<string, unknown>, field: Field | undefined, locale: string): unknown {
  if (!field) return undefined;
  const value = values[field.attributes.api_key];
  return field.attributes.localized ? (value as Record<string, unknown> | null | undefined)?.[locale] : value;
}

/** Reads the values of the form for the checks. `fallback` has the fields that DatoCMS uses when the SEO field is empty. */
export function toEntry(
  values: Record<string, unknown>,
  locale: string,
  map: FieldMap,
  fallback: Pick<FieldMap, "title" | "description">,
  project: Project,
): Entry {
  const text = (part: "title" | "description") => {
    const fields = [map[part], fallback[part]].filter((field) => field !== undefined);
    if (fields.length === 0) return undefined;
    const texts = fields.map((field) => {
      const value = valueOf(values, field, locale);
      return field.attributes.field_type === "seo" ? (value as Record<string, unknown> | null | undefined)?.[part] : value;
    });
    return texts.find((value): value is string => typeof value === "string" && value.trim() !== "") ?? null;
  };
  const plain = (field: Field | undefined) => {
    const value = valueOf(values, field, locale);
    return typeof value === "string" ? value : field && null;
  };
  return {
    title: text("title"),
    description: text("description"),
    slug: plain(map.slug),
    keyword: plain(map.keyword),
    body: map.body && readBody(valueOf(values, map.body, locale), map.body.attributes.field_type, project),
  };
}
