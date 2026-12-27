import en from "./translations/en.json";

const ID = "birchseek";

export const prefix = (texts: Record<string, string>) =>
  Object.fromEntries(Object.entries(texts).map(([key, text]) => [`${ID}.${key}`, text]));

/** The descriptor of a text, for `formatMessage`. */
export const t = (key: keyof typeof en) => ({ id: `${ID}.${key}`, defaultMessage: en[key] });
