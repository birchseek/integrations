import type { RenderConfigScreenCtx } from "datocms-plugin-sdk";
import Button from "datocms-react-ui/Button";
import Canvas from "datocms-react-ui/Canvas";
import FieldWrapper from "datocms-react-ui/FieldWrapper";
import SelectInput from "datocms-react-ui/SelectInput";
import StringInput from "datocms-react-ui/StringInput";
import SwitchInput from "datocms-react-ui/SwitchInput";
import { useEffect, useState } from "react";

import { candidates, mapFields, type Field } from "./fields.ts";
import { PARTS, readSettings, type ModelSettings, type Part } from "./settings.ts";

const LABELS: Record<Part, string> = {
  title: "Title",
  description: "Description",
  body: "Text",
  slug: "Slug",
  keyword: "Keyword",
};

const byLabel = <T extends { label: string }>(options: T[]) => options.sort((a, b) => a.label.localeCompare(b.label));

export default function ConfigScreen({ ctx }: { ctx: RenderConfigScreenCtx }) {
  const [settings, setSettings] = useState(() => readSettings(ctx.plugin.attributes.parameters));
  const [modelId, setModelId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const models = byLabel(
    Object.values(ctx.itemTypes)
      .filter((model) => model !== undefined && !model.attributes.modular_block)
      .map((model) => ({ label: model!.attributes.name, value: model!.id })),
  );

  const change = (part: Partial<typeof settings>) => setSettings((present) => ({ ...present, ...part }));
  const save = async () => {
    setSaving(true);
    try {
      await ctx.updatePluginParameters({ ...settings });
      await ctx.notice("Settings saved.");
    } catch {
      await ctx.alert("DatoCMS did not save the settings. Check that your role can change plugins, then save again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Canvas ctx={ctx}>
      <FieldWrapper label="Title suffix" hint='Text that your site adds to each title, for example " | Acme". It counts toward the width.'>
        <StringInput value={settings.titleSuffix} onChange={(titleSuffix) => change({ titleSuffix: titleSuffix ?? "" })} />
      </FieldWrapper>
      <FieldWrapper hint="Turn this off when the text has its own h1.">
        <SwitchInput
          label="The page shows the title as its h1"
          value={settings.titleIsHeading}
          onChange={(on) => change({ titleIsHeading: on === true })}
        />
      </FieldWrapper>
      <FieldWrapper label="Model" hint="Each model works without settings. Select one to choose its fields or to hide the panel.">
        <SelectInput clearable options={models} value={modelId} onChange={setModelId} />
      </FieldWrapper>
      {modelId && (
        <ModelForm
          key={modelId}
          ctx={ctx}
          modelId={modelId}
          model={settings.models[modelId] ?? {}}
          onChange={(model) => change({ models: { ...settings.models, [modelId]: model } })}
        />
      )}
      <Button label="Save settings" tone="primary" disabled={saving} onClick={save} />
    </Canvas>
  );
}

interface ModelFormProps {
  ctx: RenderConfigScreenCtx;
  modelId: string;
  model: ModelSettings;
  onChange: (model: ModelSettings) => void;
}

function ModelForm({ ctx, modelId, model, onChange }: ModelFormProps) {
  const [fields, setFields] = useState<Field[] | null>(null);
  useEffect(() => {
    ctx.loadItemTypeFields(modelId).then(setFields, () => ctx.alert("DatoCMS did not give the fields of this model. Select it again."));
    // oxlint-disable-next-line react/exhaustive-deps
  }, [modelId]);
  if (!fields) return null;

  const { title_field: title, excerpt_field: excerpt } = ctx.itemTypes[modelId]!.relationships;
  const found = mapFields(fields, {}, { title: title.data?.id, description: excerpt.data?.id });
  return (
    <>
      <FieldWrapper>
        <SwitchInput
          label="Show the panel for this model"
          value={!model.hidden}
          onChange={(shown) => onChange({ ...model, hidden: !shown })}
        />
      </FieldWrapper>
      {!model.hidden &&
        PARTS.map((part) => (
          <FieldWrapper key={part} label={LABELS[part]}>
            <SelectInput
              clearable
              options={byLabel(
                candidates(fields, part).map(({ attributes }) => ({ label: attributes.label, value: attributes.api_key })),
              )}
              placeholder={found[part] ? `Automatic: ${found[part].attributes.label}` : "None"}
              value={model[part] ?? null}
              onChange={(field) => onChange({ ...model, [part]: field ?? undefined })}
            />
          </FieldWrapper>
        ))}
    </>
  );
}
