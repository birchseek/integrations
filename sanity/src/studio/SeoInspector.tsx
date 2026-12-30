import "@sanity/ui/styles.css";

import type { Severity } from "@birchseek/checks";
import { CloseIcon } from "@sanity/icons/Close";
import { Badge, Box, Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { getPublishedId, getVersionFromId, useDocumentStore, type DocumentInspectorProps } from "sanity";

import { reportOn } from "../../../shared/report.ts";
import { toEntry } from "./entry.ts";
import type { CheckedType } from "./plugin.ts";

const LABELS: Record<Severity, string> = { error: "Error", warning: "Warning", notice: "Notice" };
const TONES = { error: "critical", warning: "caution", notice: "default" } as const;

/** Lists what to fix in the document that is open. It follows each change. */
export default function SeoInspector({ documentId, documentType, onClose, checked }: DocumentInspectorProps & { checked: CheckedType }) {
  const document = useDeferredValue(useOpenDocument(documentId, documentType));
  const report = useMemo(() => document && reportOn(toEntry(document, checked), checked), [document, checked]);
  return (
    <Flex direction="column" height="fill" overflow="hidden">
      <Card borderBottom padding={3}>
        <Flex align="center" justify="space-between">
          <Text as="h2" size={1} weight="medium">
            SEO check
          </Text>
          <Button aria-label="Close" icon={CloseIcon} mode="bleed" onClick={onClose} padding={2} />
        </Flex>
      </Card>
      {report && (
        <Box flex={1} overflow="auto" padding={4}>
          <Stack gap={5}>
            {report.findings.length === 0 ? (
              <Text size={1}>Nothing to fix.</Text>
            ) : (
              <Stack as="ul" gap={4}>
                {report.findings.map(({ rule, severity, message }, index) => (
                  <Stack as="li" key={`${rule} ${index}`} gap={3}>
                    <Flex>
                      <Badge tone={TONES[severity]}>{LABELS[severity]}</Badge>
                    </Flex>
                    <Text size={1} style={{ overflowWrap: "anywhere" }}>
                      {message}
                    </Text>
                  </Stack>
                ))}
              </Stack>
            )}
            <Stack gap={3}>
              {report.facts.map(({ label, value }) => (
                <Flex key={label} gap={3} justify="space-between">
                  <Text muted size={1}>
                    {label}
                  </Text>
                  <Text size={1}>{value}</Text>
                </Flex>
              ))}
            </Stack>
          </Stack>
        </Box>
      )}
    </Flex>
  );
}

/** The version of a release when one is open, else the draft, else the published document. */
function useOpenDocument(documentId: string, documentType: string): Record<string, unknown> | null {
  const store = useDocumentStore();
  const [document, setDocument] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    const subscription = store.pair
      .editState(getPublishedId(documentId), documentType, getVersionFromId(documentId))
      .subscribe(({ ready, version, draft, published }) => {
        if (ready) setDocument(version ?? draft ?? published ?? {});
      });
    return () => subscription.unsubscribe();
  }, [store, documentId, documentType]);
  return document;
}
