<script setup lang="ts">
import type { KeywordPlace, Severity } from "@birchseek/checks";
import { computed, inject, ref, watch, type Ref } from "vue";

import { checkItem, type CheckSettings, type Width } from "./check-item.ts";

const props = withDefaults(defineProps<CheckSettings>(), { textFormat: "auto", titleIsHeading: true });

/** The values of the form, with the changes that are not saved. */
const values = inject<Ref<Record<string, unknown>>>("values", ref({}));
const settled = ref(values.value);
watch(values, (next, _previous, onCleanup) => {
  const timer = window.setTimeout(() => (settled.value = next), 200);
  onCleanup(() => window.clearTimeout(timer));
});

const hasField = computed(() => Boolean(props.titleField || props.descriptionField || props.textField));
const report = computed(() => checkItem(settled.value, props));

const ICONS: Record<Severity, string> = { error: "error", warning: "warning", notice: "info" };
const PLACES: Record<KeywordPlace["place"], string> = {
  title: "Title",
  description: "Description",
  address: "Slug",
  opening: "First paragraph",
  heading: "A heading",
};

const widthText = (width: Width | null) => (width ? `${width.width} of ${width.limit} pixels` : "None");
const facts = computed(() => {
  const { title, description, keyword } = report.value;
  return [
    ...(title === undefined ? [] : [["Title width", widthText(title)]]),
    ...(description === undefined ? [] : [["Description width", widthText(description)]]),
    ...keyword.map(({ place, found }) => [`Keyword: ${PLACES[place].toLowerCase()}`, found ? "Found" : "Not found"]),
  ];
});
</script>

<template>
  <v-notice v-if="!hasField">Select the title, the description or the text in the settings of this field.</v-notice>
  <div v-else class="seo-check">
    <p v-if="report.findings.length === 0" class="done"><v-icon name="check_circle" small /> Nothing to fix.</p>
    <ul v-else>
      <li v-for="(finding, index) in report.findings" :key="index" :class="finding.severity">
        <v-icon :name="ICONS[finding.severity]" small :aria-label="finding.severity" />
        <span>{{ finding.message }}</span>
      </li>
    </ul>
    <div v-if="facts.length > 0" class="facts">
      <div v-for="[name, value] in facts" :key="name">
        <span>{{ name }}</span>
        <span>{{ value }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.seo-check {
  display: grid;
  gap: 20px;
  padding: var(--theme--form--field--input--padding, 16px);
  border-radius: var(--theme--border-radius);
  background: var(--theme--background-subdued);
}

ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li,
.done {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  overflow-wrap: anywhere;
}

li span {
  min-width: 0;
}

.v-icon {
  flex: none;
  margin-top: 2px;
}

.error .v-icon {
  color: var(--theme--danger);
}

.warning .v-icon {
  color: var(--theme--warning);
}

.done .v-icon {
  color: var(--theme--success);
}

.facts {
  display: grid;
  gap: 4px;
  max-width: 420px;
}

.facts div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
</style>
