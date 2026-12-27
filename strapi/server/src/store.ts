import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import type { DeliveryStore } from "@birchseek/receiver";
import type { Core } from "@strapi/strapi";

import { DEFAULTS, type LastDelivery, type Settings } from "../../shared/settings.ts";

const DELIVERIES_KEPT = 100;

/** The plugin's part of Strapi's key-value table. */
export function pluginStore(strapi: Core.Strapi) {
  const store = strapi.store!({ type: "plugin", name: "birchseek" });
  const read = async <T>(key: string, fallback: T) => ((await store.get({ key })) as T | null) ?? fallback;
  const write = (key: string, value: unknown) => store.set({ key, value });

  const deliveries: DeliveryStore = {
    get: async (id) =>
      (await read<[string, string][]>("deliveries", [])).find(([known]) => known === id)?.[1],
    set: async (id, answer) => {
      const known = await read<[string, string][]>("deliveries", []);
      await write("deliveries", [...known, [id, answer]].slice(-DELIVERIES_KEPT));
    },
  };

  return {
    deliveries,
    settings: async (): Promise<Settings> => ({ ...DEFAULTS, ...(await read("settings", {})) }),
    saveSettings: (settings: Settings) => write("settings", settings),
    secret: async () => {
      const sealed = await read<string | null>("secret", null);
      return sealed && open(sealed, sealingKey(strapi));
    },
    hasSecret: async () => (await read("secret", null)) !== null,
    saveSecret: (secret: string) => write("secret", seal(secret, sealingKey(strapi))),
    lastDelivery: () => read<LastDelivery | null>("lastDelivery", null),
    saveLastDelivery: (delivery: LastDelivery) => write("lastDelivery", delivery),
  };
}

/** A copy of the database without the server's configuration does not show the secret. */
function sealingKey(strapi: Core.Strapi): Buffer {
  const secret =
    strapi.config.get<string>("admin.secrets.encryptionKey") || strapi.config.get<string>("admin.apiToken.salt");
  if (!secret) throw new Error("Set `apiToken.salt` in config/admin before you save the signing secret.");
  return createHash("sha256").update(`birchseek:${secret}`).digest();
}

export function seal(text: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Returns `null` when the key changed since the text was sealed. */
export function open(sealed: string, key: Buffer): string | null {
  const bytes = Buffer.from(sealed, "base64");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
