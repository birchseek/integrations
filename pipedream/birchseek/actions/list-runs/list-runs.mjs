import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-list-runs",
  name: "List Runs",
  description: "List a project's runs, newest first. A run is the production of one article. Set the status to `awaiting_approval` to find the runs that wait for a person. Use **Get Run** for the next step of one. [See the documentation](https://birchseek.com/docs/api/#routes)",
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
        "runStatus",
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
    const runs = await this.birchseek.getPaginatedItems({
      $,
      method: "listRuns",
      key: "runs",
      projectId: this.projectId,
      params: {
        status: this.status,
      },
      max: this.maxResults,
    });
    $.export("$summary", `Found ${runs.length} run${runs.length === 1
      ? ""
      : "s"}`);
    return runs;
  },
};
