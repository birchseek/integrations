import { check, type Severity } from "@birchseek/checks";
import { Flex, Typography } from "@strapi/design-system";
import { unstable_useContentManagerContext as useContentManagerContext } from "@strapi/strapi/admin";
import { useDeferredValue, useMemo } from "react";
import { useIntl } from "react-intl";

import { toDocument, type CheckedFields } from "./document.ts";
import { t } from "./translations.ts";

const COLORS: Record<Severity, string> = { error: "danger600", warning: "warning600", notice: "neutral600" };

export default function Findings({ fields }: { fields: CheckedFields }) {
  const { formatMessage } = useIntl();
  const { form } = useContentManagerContext() as unknown as { form: { values?: Record<string, unknown> } };
  const values = useDeferredValue(form.values);
  const findings = useMemo(() => check(toDocument(values ?? {}, fields)), [values, fields]);
  if (findings.length === 0) {
    return <Typography textColor="success600">{formatMessage(t("check.empty"))}</Typography>;
  }
  return (
    <Flex tag="ul" direction="column" alignItems="stretch" gap={3} width="100%">
      {findings.map(({ rule, severity, message }, index) => (
        <li key={`${rule} ${index}`}>
          <Typography variant="pi" fontWeight="bold" textColor={COLORS[severity]} tag="p">
            {formatMessage(t(`check.${severity}`))}
          </Typography>
          <Typography variant="pi" tag="p" style={{ overflowWrap: "anywhere" }}>
            {message}
          </Typography>
        </li>
      ))}
    </Flex>
  );
}
