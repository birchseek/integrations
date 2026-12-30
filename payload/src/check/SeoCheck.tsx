import type { Severity } from "@birchseek/checks";
import { useAllFormFields, useConfig } from "@payloadcms/ui";
import { useDeferredValue, useEffect, useMemo, useState, type CSSProperties } from "react";

import { reportOn } from "../../../shared/report.ts";
import type { SeoCheckProps } from "../fields.ts";
import { toEntry, uploadsIn, type MediaFile } from "./entry.ts";

const LABELS: Record<Severity, string> = { error: "Error", warning: "Warning", notice: "Notice" };
const COLORS: Record<Severity, string> = {
  error: "var(--theme-error-600)",
  warning: "var(--theme-warning-600)",
  notice: "var(--theme-elevation-600)",
};
const list: CSSProperties = { display: "grid", gap: "0.75rem", listStyle: "none", margin: 0, padding: 0 };
const row: CSSProperties = { display: "flex", justifyContent: "space-between", gap: "1rem" };

/** Lists what to fix in the entry, with the changes that are not saved. */
export function SeoCheck({ paths, altField, titleSuffix, titleIsHeading }: SeoCheckProps) {
  const [current] = useAllFormFields();
  const fields = useDeferredValue(current);
  const files = useFiles(fields[paths.body]?.value, altField);
  const { findings, facts } = useMemo(() => {
    const entry = toEntry((path) => fields[path]?.value, paths, ({ relationTo, id }) => files[`${relationTo}/${id}`]);
    return reportOn(entry, { titleSuffix, titleIsHeading });
  }, [fields, paths, files, titleSuffix, titleIsHeading]);

  return (
    <section aria-label="SEO check" className="field-type birchseek-check" style={{ display: "grid", gap: "0.75rem" }}>
      <strong>SEO check</strong>
      {findings.length === 0 ? (
        <span>Nothing to fix.</span>
      ) : (
        <ul style={list}>
          {findings.map(({ rule, severity, message }, index) => (
            <li key={`${rule} ${index}`} style={{ overflowWrap: "anywhere" }}>
              <strong style={{ color: COLORS[severity] }}>{LABELS[severity]}</strong>
              <br />
              {message}
            </li>
          ))}
        </ul>
      )}
      <div>
        {facts.map(({ label, value }) => (
          <div key={label} style={row}>
            <span>{label}</span>
            <span>{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The names and the alt texts are in the upload collection, and the form has only the ids of the files. */
function useFiles(body: unknown, altField: string): Record<string, MediaFile> {
  const { config } = useConfig();
  const [files, setFiles] = useState<Record<string, MediaFile>>({});
  const wanted = uploadsIn(body)
    .map(({ relationTo, id }) => `${relationTo}/${id}`)
    .sort()
    .join(" ");
  const api = `${config.serverURL ?? ""}${config.routes.api}`;
  useEffect(() => {
    const abort = new AbortController();
    const load = async (key: string) => {
      const answer = await fetch(`${api}/${key}?depth=0`, { credentials: "include", signal: abort.signal });
      if (!answer.ok) return [];
      const file = (await answer.json()) as Record<string, unknown>;
      // A collection without the field says nothing about alt texts.
      return altField in file ? [[key, { name: String(file.filename), alt: String(file[altField] ?? "") }] as const] : [];
    };
    const keys = [...new Set(wanted.split(" "))].filter(Boolean);
    Promise.all(keys.map(load)).then(
      (found) => setFiles(Object.fromEntries(found.flat())),
      () => undefined,
    );
    return () => abort.abort();
  }, [wanted, api, altField]);
  return files;
}
