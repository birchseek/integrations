import { useFetchClient } from "@strapi/strapi/admin";
import { lazy, Suspense, useEffect, useState } from "react";
import { useIntl } from "react-intl";

import type { CheckedFields } from "./document.ts";
import { t } from "./translations.ts";

/** The checks are large, so only the pages that show them load them. */
const Findings = lazy(() => import("./Findings.tsx"));

let fields: Promise<CheckedFields | null> | undefined;

/** A panel next to the entry, for the content type that is chosen in the settings. */
export function CheckPanel({ model }: { model: string }) {
  const { get } = useFetchClient();
  const { formatMessage } = useIntl();
  const [checked, setChecked] = useState<CheckedFields | null>(null);
  useEffect(() => {
    fields ??= get<CheckedFields | null>("/birchseek/fields").then(({ data }) => data || null);
    fields.then(setChecked, () => (fields = undefined));
    return () => {
      // The next entry reads the settings again.
      fields = undefined;
    };
  }, [get]);
  if (checked?.contentType !== model) return null;
  return {
    title: formatMessage(t("check.title")),
    content: (
      <Suspense>
        <Findings fields={checked} />
      </Suspense>
    ),
  };
}
