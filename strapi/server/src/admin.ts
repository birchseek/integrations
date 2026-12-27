import type { Core } from "@strapi/strapi";

import {
  bodyFormat,
  problem,
  ROLE_NAMES,
  type Settings,
  type SettingsView,
} from "../../shared/settings.ts";
import { listContentTypes } from "./content-types.ts";
import { endpointPath } from "./endpoint.ts";
import { pluginStore } from "./store.ts";

const action = (uid: string, displayName: string) => ({
  section: "settings",
  category: "BirchSeek",
  pluginName: "birchseek",
  uid,
  displayName,
});
export const PERMISSIONS = [action("settings.read", "Read"), action("settings.update", "Edit")];

const route = (method: string, path: string, handler: string, permission?: string) => ({
  method,
  path,
  handler: `admin.${handler}`,
  config: {
    policies: [
      "admin::isAuthenticatedAdmin",
      ...(permission
        ? [{ name: "admin::hasPermissions", config: { actions: [`plugin::birchseek.${permission}`] } }]
        : []),
    ],
  },
});

interface Context {
  request: { body?: unknown };
  body: unknown;
  badRequest: (message: string) => unknown;
}

export const admin = {
  routes: [
    route("GET", "/settings", "read", "settings.read"),
    route("PUT", "/settings", "update", "settings.update"),
    // Each person who edits an entry sees the checks, so this needs no permission of its own.
    route("GET", "/fields", "fields"),
  ],
  controller: ({ strapi }: { strapi: Core.Strapi }) => ({
    async read(ctx: Context) {
      ctx.body = await view(strapi);
    },

    async update(ctx: Context) {
      const input = parse(ctx.request.body);
      if (!input) return ctx.badRequest("The settings are not valid.");
      const wrong = problem(input.settings, listContentTypes(strapi));
      if (wrong) return ctx.badRequest(wrong);
      const store = pluginStore(strapi);
      if (input.secret) await store.saveSecret(input.secret);
      await store.saveSettings(input.settings);
      ctx.body = await view(strapi);
    },

    async fields(ctx: Context) {
      const { contentType, fields } = await pluginStore(strapi).settings();
      const info = listContentTypes(strapi).find(({ uid }) => uid === contentType);
      const body = info?.attributes.find(({ name }) => name === fields.body);
      ctx.body = info && body ? { contentType, fields, seo: info.seo, format: bodyFormat(body) } : null;
    },
  }),
};

async function view(strapi: Core.Strapi): Promise<SettingsView> {
  const store = pluginStore(strapi);
  return {
    settings: await store.settings(),
    hasSecret: await store.hasSecret(),
    endpoint: `${strapi.config.get<string>("server.absoluteUrl") ?? ""}${endpointPath(strapi)}`,
    contentTypes: listContentTypes(strapi),
    lastDelivery: await store.lastDelivery(),
  };
}

export function parse(body: unknown): { settings: Settings; secret: string } | null {
  if (typeof body !== "object" || body === null) return null;
  const { settings, secret = "" } = body as { settings?: Partial<Settings>; secret?: unknown };
  if (typeof settings !== "object" || settings === null || typeof secret !== "string") return null;
  const { contentType, fields, publish, urlTemplate } = settings;
  if (contentType !== null && typeof contentType !== "string") return null;
  if (typeof publish !== "boolean" || typeof urlTemplate !== "string") return null;
  if (typeof fields !== "object" || fields === null) return null;
  const chosen: Settings["fields"] = {};
  for (const role of ROLE_NAMES) {
    const name: unknown = fields[role];
    if (typeof name === "string" && name) chosen[role] = name;
    else if (name !== undefined && name !== "") return null;
  }
  return {
    settings: { contentType, fields: chosen, publish, urlTemplate: urlTemplate.trim() },
    secret: secret.trim(),
  };
}
