import type { StrapiApp } from "@strapi/strapi/admin";

import { CheckPanel } from "./CheckPanel.tsx";
import en from "./translations/en.json";
import { prefix, t } from "./translations.ts";

export default {
  register(app: StrapiApp) {
    app.registerPlugin({ id: "birchseek", name: "BirchSeek" });
    app.addSettingsLink("global", {
      id: "birchseek",
      to: "birchseek",
      intlLabel: t("name"),
      Component: () => import("./SettingsPage.tsx"),
      permissions: [{ action: "plugin::birchseek.settings.read", subject: null }],
    });
  },
  bootstrap(app: StrapiApp) {
    const { apis } = app.getPlugin("content-manager") as unknown as {
      apis: { addEditViewSidePanel: (panels: unknown[]) => void };
    };
    apis.addEditViewSidePanel([CheckPanel]);
  },
  async registerTrads({ locales }: { locales: string[] }) {
    return locales.map((locale) => ({ locale, data: locale === "en" ? prefix(en) : {} }));
  },
};
