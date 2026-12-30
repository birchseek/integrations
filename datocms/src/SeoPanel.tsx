import type { Severity } from "@birchseek/checks";
import type { RenderItemFormSidebarPanelCtx } from "datocms-plugin-sdk";
import Canvas from "datocms-react-ui/Canvas";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { reportOn } from "../../shared/report.ts";
import { idsIn, type Asset, type Project } from "./body.ts";
import { toEntry, valueOf } from "./entry.ts";
import { mapFields, type Field } from "./fields.ts";
import "./panel.css";
import { readSettings } from "./settings.ts";

const LABELS: Record<Severity, string> = { error: "Error", warning: "Warning", notice: "Notice" };

/** Lists what to fix in the record, with the changes that are not saved. */
export default function SeoPanel({ ctx }: { ctx: RenderItemFormSidebarPanelCtx }) {
  const { itemType, locale } = ctx;
  const values = useDeferredValue(ctx.formValues);
  const settings = useMemo(() => readSettings(ctx.plugin.attributes.parameters), [ctx.plugin.attributes.parameters]);
  const [fields, setFields] = useState<Field[] | null>(null);
  useEffect(() => {
    ctx.loadItemTypeFields(itemType.id).then(setFields, () => ctx.alert("SEO Check could not read the fields of this model."));
    // `ctx` is a new object after each change of the form.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [itemType.id]);

  const { title_field: title, excerpt_field: excerpt } = itemType.relationships;
  const hints = { title: title.data?.id, description: excerpt.data?.id };
  const map = useMemo(
    () => fields && mapFields(fields, settings.models[itemType.id] ?? {}, hints),
    [fields, settings, itemType.id, hints.title, hints.description],
  );
  const body = map && valueOf(values, map.body, locale);
  const project = useProject(ctx, body);
  const report = useMemo(() => {
    if (!fields || !map) return null;
    const byId = (id: string | undefined) => fields.find((field) => field.id === id);
    const fallback = { title: byId(hints.title), description: byId(hints.description) };
    return reportOn(toEntry(values, locale, map, fallback, project), settings);
  }, [fields, map, values, locale, project, settings, hints.title, hints.description]);

  return (
    <Canvas ctx={ctx}>
      {report && Object.keys(map ?? {}).length === 0 && <p>This model has no field with a title, a description or a text.</p>}
      {report && Object.keys(map ?? {}).length > 0 && (
        <div className="report">
          {report.findings.length === 0 ? (
            <p>Nothing to fix.</p>
          ) : (
            <ul>
              {report.findings.map(({ rule, severity, message }, index) => (
                <li key={`${rule} ${index}`}>
                  <strong className={severity}>{LABELS[severity]}</strong>
                  <span>{message}</span>
                </li>
              ))}
            </ul>
          )}
          <dl>
            {report.facts.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Canvas>
  );
}

/** Loads the block models and the assets that the text has, one time each. */
function useProject(ctx: RenderItemFormSidebarPanelCtx, body: unknown): Project {
  const [models, setModels] = useState<Record<string, Field[]>>({});
  const [assets, setAssets] = useState<Record<string, Asset>>({});
  const { uploads, blockModels } = useMemo(() => idsIn(body), [body]);
  const locale = ctx.locale;
  const missingModels = blockModels.filter((id) => !models[id]).join(" ");
  const missingUploads = uploads.filter((id) => !assets[`${locale} ${id}`]).join(" ");

  useEffect(() => {
    for (const id of missingModels.split(" ").filter(Boolean)) {
      // A model that does not load is a block that the check leaves out.
      ctx.loadItemTypeFields(id).then(
        (loaded) => setModels((present) => ({ ...present, [id]: loaded })),
        () => setModels((present) => ({ ...present, [id]: [] })),
      );
    }
    // oxlint-disable-next-line react/exhaustive-deps
  }, [missingModels]);

  useEffect(() => {
    const ids = missingUploads.split(" ").filter(Boolean);
    if (ids.length === 0) return;
    ctx.loadUploads(ids).then(
      (loaded) => {
        const found = ids.map((id, i) => {
          const metadata = loaded[i]?.attributes.default_field_metadata as
            | Record<string, { alt?: string | null } | undefined>
            | undefined;
          return [
            `${locale} ${id}`,
            { filename: loaded[i]?.attributes.filename ?? id, alt: metadata?.[locale]?.alt ?? null },
          ] as const;
        });
        setAssets((present) => ({ ...present, ...Object.fromEntries(found) }));
      },
      () => undefined,
    );
    // oxlint-disable-next-line react/exhaustive-deps
  }, [missingUploads, locale]);

  return useMemo(
    () => ({ blockFields: (id) => models[id], asset: (id) => assets[`${locale} ${id}`] }),
    [models, assets, locale],
  );
}
