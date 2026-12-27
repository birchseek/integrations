import { Box, Button, Field, Flex, Grid, IconButton, Main, SingleSelect, SingleSelectOption, TextInput, Typography } from "@strapi/design-system";
import { Check, Duplicate } from "@strapi/icons";
import { Layouts, Page, useFetchClient, useNotification } from "@strapi/strapi/admin";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useIntl } from "react-intl";

import { fits, ROLE_NAMES, ROLES, suggestFields, type Role, type Settings, type SettingsView } from "../../shared/settings.ts";
import { t } from "./translations.ts";

const PATH = "/birchseek/settings";
/** The select has no empty value. */
const NONE = "-";

export default function SettingsPage() {
  const { formatMessage } = useIntl();
  const { get, put } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [view, setView] = useState<SettingsView | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [secret, setSecret] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "saving" | "failed">("loading");

  const show = (next: SettingsView) => {
    setView(next);
    setSettings(next.settings);
    setSecret("");
    setState("ready");
  };
  useEffect(() => {
    get<SettingsView>(PATH).then(({ data }) => show(data), () => setState("failed"));
  }, [get]);

  if (state === "failed") return <Page.Error />;
  if (!view || !settings) return <Page.Loading />;

  const change = (part: Partial<Settings>) => setSettings({ ...settings, ...part });
  const contentType = view.contentTypes.find(({ uid }) => uid === settings.contentType);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setState("saving");
    try {
      show((await put<SettingsView>(PATH, { settings, secret })).data);
      toggleNotification({ type: "success", message: formatMessage(t("settings.saved")) });
    } catch (error) {
      setState("ready");
      const message = (error as Error).message || formatMessage(t("settings.failed"));
      toggleNotification({ type: "danger", message });
    }
  };

  return (
    <Main>
      <Page.Title>{formatMessage(t("name"))}</Page.Title>
      <form onSubmit={save}>
        <Layouts.Header
          title={formatMessage(t("name"))}
          subtitle={formatMessage(t("settings.subtitle"))}
          primaryAction={
            <Button type="submit" startIcon={<Check />} loading={state === "saving"}>
              {formatMessage(t("settings.save"))}
            </Button>
          }
        />
        <Layouts.Content>
          <Flex direction="column" alignItems="stretch" gap={6}>
            <Section title={formatMessage(t("fields.title"))} hint={formatMessage(t("fields.hint"))}>
              <Grid.Root gap={5}>
                <Choice
                  label={formatMessage(t("fields.type"))}
                  value={settings.contentType}
                  options={view.contentTypes.map(({ uid, name }) => ({ value: uid, label: name }))}
                  onChange={(uid) => {
                    const next = view.contentTypes.find((type) => type.uid === uid);
                    change({ contentType: uid, fields: next ? suggestFields(next) : {} });
                  }}
                />
              </Grid.Root>
              {contentType && (
                <Grid.Root gap={5}>
                  {ROLE_NAMES.map((role: Role) => (
                    <Choice
                      key={role}
                      label={ROLES[role].label}
                      required={role === "title" || role === "body"}
                      value={settings.fields[role] ?? null}
                      options={contentType.attributes
                        .filter((attribute) => fits(role, attribute))
                        .map(({ name }) => ({ value: name, label: name }))}
                      onChange={(name) =>
                        change({ fields: { ...settings.fields, [role]: name ?? undefined } })
                      }
                    />
                  ))}
                </Grid.Root>
              )}
              {contentType?.seo && (
                <Typography textColor="neutral600">
                  {formatMessage(t("fields.seo"), { name: contentType.seo })}
                </Typography>
              )}
            </Section>

            <Section title={formatMessage(t("receive.title"))} hint={formatMessage(t("receive.hint"))}>
              <Typography>{formatMessage(t("receive.step1"))}</Typography>
              <Endpoint address={view.endpoint} />
              <Typography>{formatMessage(t("receive.step2"))}</Typography>
              <Field.Root
                name="secret"
                hint={view.hasSecret ? formatMessage(t("receive.secret-saved")) : undefined}
              >
                <Field.Label>{formatMessage(t("receive.secret"))}</Field.Label>
                <TextInput
                  type="password"
                  autoComplete="off"
                  placeholder={view.hasSecret ? "••••••••" : "whsec_..."}
                  value={secret}
                  onChange={(event: { target: { value: string } }) => setSecret(event.target.value)}
                />
                <Field.Hint />
              </Field.Root>
              <Typography>{formatMessage(t("receive.step3"))}</Typography>
              <Grid.Root gap={5}>
                <Choice
                  label={formatMessage(t("receive.publish"))}
                  hint={formatMessage(
                    t(contentType && !contentType.draftAndPublish ? "receive.no-drafts" : "receive.publish-hint"),
                  )}
                  required
                  value={settings.publish ? "published" : "draft"}
                  options={[
                    { value: "draft", label: formatMessage(t("receive.draft")) },
                    { value: "published", label: formatMessage(t("receive.published")) },
                  ]}
                  onChange={(status) => change({ publish: status === "published" })}
                />
                <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                  <Field.Root name="urlTemplate" hint={formatMessage(t("receive.url-hint"), { slug: "{slug}" })}>
                    <Field.Label>{formatMessage(t("receive.url"))}</Field.Label>
                    <TextInput
                      placeholder="https://example.com/blog/{slug}"
                      value={settings.urlTemplate}
                      onChange={(event: { target: { value: string } }) =>
                        change({ urlTemplate: event.target.value })
                      }
                    />
                    <Field.Hint />
                  </Field.Root>
                </Grid.Item>
              </Grid.Root>
              <LastDelivery view={view} />
            </Section>
          </Flex>
        </Layouts.Content>
      </form>
    </Main>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <Box background="neutral0" hasRadius shadow="filterShadow" padding={6}>
      <Flex direction="column" alignItems="stretch" gap={4}>
        <Flex direction="column" alignItems="stretch" gap={1}>
          <Typography variant="delta" tag="h2">
            {title}
          </Typography>
          <Typography textColor="neutral600">{hint}</Typography>
        </Flex>
        {children}
      </Flex>
    </Box>
  );
}

interface ChoiceProps {
  label: string;
  hint?: string;
  required?: boolean;
  value: string | null;
  options: { value: string; label: string }[];
  onChange: (value: string | null) => void;
}

function Choice({ label, hint, required, value, options, onChange }: ChoiceProps) {
  const { formatMessage } = useIntl();
  return (
    <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
      <Field.Root required={required} hint={hint}>
        <Field.Label>{label}</Field.Label>
        <SingleSelect
          value={value ?? NONE}
          onChange={(next: string | number) => onChange(next === NONE ? null : String(next))}
        >
          {!required && <SingleSelectOption value={NONE}>{formatMessage(t("fields.none"))}</SingleSelectOption>}
          {options.map((option) => (
            <SingleSelectOption key={option.value} value={option.value}>
              {option.label}
            </SingleSelectOption>
          ))}
        </SingleSelect>
        <Field.Hint />
      </Field.Root>
    </Grid.Item>
  );
}

function Endpoint({ address }: { address: string }) {
  const { formatMessage } = useIntl();
  const { toggleNotification } = useNotification();
  // Without `url` in config/server, the server does not know its own address.
  const full = /^https?:/.test(address) ? address : `${window.location.origin}${address}`;
  return (
    <Flex gap={2}>
      <Box background="neutral100" hasRadius paddingLeft={3} paddingRight={3} paddingTop={2} paddingBottom={2}>
        <Typography fontWeight="semiBold">{full}</Typography>
      </Box>
      <IconButton
        label={formatMessage(t("receive.copy"))}
        onClick={async () => {
          await navigator.clipboard.writeText(full);
          toggleNotification({ type: "success", message: formatMessage(t("receive.copied")) });
        }}
      >
        <Duplicate />
      </IconButton>
    </Flex>
  );
}

function LastDelivery({ view: { lastDelivery } }: { view: SettingsView }) {
  const { formatMessage, formatDate } = useIntl();
  return (
    <Flex direction="column" alignItems="stretch" gap={1}>
      <Typography variant="pi" fontWeight="bold">
        {formatMessage(t("receive.last"))}
      </Typography>
      <Typography textColor="neutral600">
        {lastDelivery
          ? `${formatDate(lastDelivery.at, { dateStyle: "medium", timeStyle: "short" })}, ${lastDelivery.title}: ${lastDelivery.result}`
          : formatMessage(t("receive.never"))}
      </Typography>
    </Flex>
  );
}
