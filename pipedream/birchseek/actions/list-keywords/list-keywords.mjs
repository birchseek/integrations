import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-list-keywords",
  name: "List Keywords",
  description: "List a project's keywords, best first. The `id` of a keyword starts an article with **Start Article**. Use **Add Keywords** to add your own. [See the documentation](https://birchseek.com/docs/api/#routes)",
  version: "0.0.1",
  type: "action",
  ai: "optimized",
  annotations: {
    readOnlyHint: true,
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
    status: {
      propDefinition: [
        birchseek,
        "keywordStatus",
      ],
    },
    maxResults: {
      propDefinition: [
        birchseek,
        "maxResults",
      ],
    },
  },
  async run({ $ }) {
    const opportunities = await this.birchseek.getPaginatedItems({
      $,
      method: "listKeywords",
      key: "opportunities",
      projectId: this.projectId,
      params: {
        status: this.status,
      },
      max: this.maxResults,
    });
    $.export("$summary", `Found ${opportunities.length} keyword${opportunities.length === 1
      ? ""
      : "s"}`);
    return opportunities;
  },
};
