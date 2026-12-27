import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-add-keywords",
  name: "Add Keywords",
  description: "Add keywords to a project's list. Keywords that are in the list are skipped. Costs 1 credit for each started 50 new keywords. Use **List Keywords** afterwards to get their IDs. [See the documentation](https://birchseek.com/docs/api/#add-keywords)",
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
    phrases: {
      type: "string[]",
      label: "Keywords",
      description: "The keywords, at most 500, e.g. `[\"crm for plumbers\", \"plumbing invoice app\"]`.",
    },
  },
  async run({ $ }) {
    const response = await this.birchseek.addKeywords({
      $,
      projectId: this.projectId,
      data: {
        phrases: this.phrases,
      },
    });
    $.export("$summary", `Added ${response.added} and skipped ${response.skipped.length} keywords`);
    return response;
  },
};
