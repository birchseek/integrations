import type { Core } from "@strapi/strapi";

import { admin, PERMISSIONS } from "./admin.ts";
import { entrySchema } from "./article/entries.ts";
import { registerEndpoint } from "./endpoint.ts";

export default {
  register: ({ strapi }: { strapi: Core.Strapi }) => registerEndpoint(strapi),
  bootstrap: ({ strapi }: { strapi: Core.Strapi }) =>
    strapi.service("admin::permission").actionProvider.registerMany(PERMISSIONS),
  contentTypes: { entry: { schema: entrySchema } },
  controllers: { admin: admin.controller },
  routes: { admin: { type: "admin", routes: admin.routes } },
};
