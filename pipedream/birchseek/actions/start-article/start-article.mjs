import { ConfigurationError } from "@pipedream/platform";
import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-start-article",
  name: "Start Article",
  description: "Start the research and writing of one article. This costs credits. Give a topic or a keyword ID, not both. The run then waits at four gates: use **Get Run** to follow it and **Approve Gate** to approve each one. [See the documentation](https://birchseek.com/docs/api/#start-an-article)",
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
    },
    topic: {
      type: "string",
      label: "Topic",
      description: "What the article is about, e.g. `crm for plumbers`. Required without `keywordId`.",
      optional: true,
    },
    keywordId: {
      propDefinition: [
        birchseek,
        "keywordId",
        (c) => ({
          projectId: c.projectId,
        }),
      ],
      optional: true,
    },
    title: {
      type: "string",
      label: "Title",
      description: "The title of the article, e.g. `The best CRM for plumbers`. By default BirchSeek writes it.",
      optional: true,
    },
    instructions: {
      type: "string",
      label: "Instructions",
      description: "Instructions for this article only, at most 2,000 characters, e.g. `Write for owners of small firms.`",
      optional: true,
    },
    referenceUrl: {
      type: "string",
      label: "Reference URL",
      description: "A page whose structure and tone the brief follows, e.g. `https://example.com/guide`.",
      optional: true,
    },
    aiImages: {
      type: "boolean",
      label: "AI Images",
      description: "Set to `false` for an article with no AI images, e.g. `true`. Defaults to `true`.",
      optional: true,
    },
    idempotencyKey: {
      type: "string",
      label: "Idempotency Key",
      description: "A value that names this start, e.g. `row-1842`. A second start with the same key and input returns the first run and costs nothing.",
      optional: true,
    },
  },
  async run({ $ }) {
    if (!this.topic === !this.keywordId) {
      throw new ConfigurationError("Give either a topic or a keyword ID.");
    }
    const response = await this.birchseek.startRun({
      $,
      projectId: this.projectId,
      headers: {
        "Idempotency-Key": this.idempotencyKey,
      },
      data: {
        topic: this.topic,
        opportunity_id: this.keywordId,
        title_override: this.title,
        instructions: this.instructions,
        reference_url: this.referenceUrl,
        ai_images: this.aiImages,
      },
    });
    $.export("$summary", response.created
      ? `Started run ${response.run.id}`
      : `Found run ${response.run.id}, which this key started before`);
    return response;
  },
};
