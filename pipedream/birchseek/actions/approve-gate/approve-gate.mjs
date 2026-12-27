import { ConfigurationError } from "@pipedream/platform";
import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-approve-gate",
  name: "Approve Gate",
  description: "Approve the gate where a run waits. `topic_approval` needs a keyword ID and `publish_approval` needs a connector ID. The approval of `publish_approval` puts the article on the site. A draft below the quality bar is refused, and the error lists each check that fails. Use **Get Run** first to see which gate waits. [See the documentation](https://birchseek.com/docs/api/#approve-or-reject-a-gate)",
  version: "0.0.1",
  type: "action",
  ai: "optimized",
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  props: {
    birchseek,
    projectId: {
      propDefinition: [
        birchseek,
        "projectId",
      ],
      description: "The ID of the project, e.g. `0199f0c8-1111-7000-8000-000000000001`. Use **List Projects** to find it (the `id` field). It only helps to find the other IDs, so leave it out when you have them.",
      optional: true,
    },
    runId: {
      propDefinition: [
        birchseek,
        "runId",
        (c) => ({
          projectId: c.projectId,
        }),
      ],
    },
    gate: {
      propDefinition: [
        birchseek,
        "gate",
      ],
    },
    keywordId: {
      propDefinition: [
        birchseek,
        "keywordId",
        (c) => ({
          projectId: c.projectId,
        }),
      ],
      description: "Only for `topic_approval`: the ID of the keyword to write about, e.g. `0199f0c8-1111-7000-8000-000000000004`. Use **List Keywords** to find it (the `id` field).",
      optional: true,
    },
    connectorId: {
      propDefinition: [
        birchseek,
        "connectorId",
        (c) => ({
          projectId: c.projectId,
        }),
      ],
      description: "Only for `publish_approval`: the ID of the connector to publish to, e.g. `0199f0c8-1111-7000-8000-000000000009`. Use **List Connectors** to find it (the `id` field).",
      optional: true,
    },
    publishDate: {
      type: "string",
      label: "Publish Date",
      description: "Only for `publish_approval`: an ISO 8601 time in the future that schedules the article, e.g. `2027-01-15T09:00:00Z`. By default it is published now.",
      optional: true,
    },
    note: {
      propDefinition: [
        birchseek,
        "note",
      ],
    },
  },
  async run({ $ }) {
    const payloads = {
      topic_approval: {
        opportunity_id: this.keywordId,
      },
      publish_approval: {
        connector_id: this.connectorId,
        publish_date: this.publishDate,
      },
    };
    if (this.gate === "topic_approval" && !this.keywordId) {
      throw new ConfigurationError("The topic gate needs a keyword ID.");
    }
    if (this.gate === "publish_approval" && !this.connectorId) {
      throw new ConfigurationError("The publish gate needs a connector ID.");
    }
    const response = await this.birchseek.approveGate({
      $,
      runId: this.runId,
      gate: this.gate,
      data: {
        payload: payloads[this.gate] ?? {},
        note: this.note,
      },
    });
    $.export("$summary", `Approved ${this.gate} of run ${this.runId}`);
    return response;
  },
};
