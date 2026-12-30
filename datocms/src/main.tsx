import "datocms-react-ui/styles.css";

import { connect } from "datocms-plugin-sdk";
import { lazy, StrictMode, Suspense, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

import { readSettings } from "./settings.ts";

// DatoCMS opens the page one time without a screen, to ask which panels there are.
const ConfigScreen = lazy(() => import("./ConfigScreen.tsx"));
const SeoPanel = lazy(() => import("./SeoPanel.tsx"));

const root = createRoot(document.getElementById("root")!);
const render = (screen: ReactNode) =>
  root.render(
    <StrictMode>
      <Suspense>{screen}</Suspense>
    </StrictMode>,
  );

connect({
  itemFormSidebarPanels: (itemType, ctx) =>
    itemType.attributes.modular_block || readSettings(ctx.plugin.attributes.parameters).models[itemType.id]?.hidden
      ? []
      : [{ id: "seo-check", label: "SEO check", startOpen: true }],
  renderItemFormSidebarPanel: (_id, ctx) => render(<SeoPanel ctx={ctx} />),
  renderConfigScreen: (ctx) => render(<ConfigScreen ctx={ctx} />),
});
