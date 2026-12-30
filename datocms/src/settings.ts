/** The parts of a page that the check reads. */
export const PARTS = ["title", "description", "body", "slug", "keyword"] as const;
export type Part = (typeof PARTS)[number];

/** The API key of the field for each part. A part that is left out is found by its type. */
export type ModelSettings = Partial<Record<Part, string>> & { hidden?: boolean };

export interface Settings {
  titleSuffix: string;
  titleIsHeading: boolean;
  /** By the id of the model. */
  models: Record<string, ModelSettings>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads the parameters that DatoCMS keeps for the plugin. They are empty after the installation. */
export function readSettings(parameters: Record<string, unknown> | null): Settings {
  const { models: given, titleSuffix, titleIsHeading } = parameters ?? {};
  const models = isObject(given) ? given : {};
  return {
    titleSuffix: typeof titleSuffix === "string" ? titleSuffix : "",
    titleIsHeading: titleIsHeading !== false,
    models: Object.fromEntries(
      Object.entries(models)
        .filter((entry): entry is [string, Record<string, unknown>] => isObject(entry[1]))
        .map(([id, model]) => [id, readModel(model)]),
    ),
  };
}

function readModel(model: Record<string, unknown>): ModelSettings {
  const settings: ModelSettings = model.hidden === true ? { hidden: true } : {};
  for (const part of PARTS) {
    const field = model[part];
    if (typeof field === "string" && field) settings[part] = field;
  }
  return settings;
}
