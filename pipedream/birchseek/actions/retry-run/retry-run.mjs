import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-retry-run",
  name: "Retry Run",
  description: "Start a failed run again at the step that failed. Use it when **Get Run** returns `retry_run` as `next_action.kind`. [See the documentation](https://birchseek.com/docs/api/#follow-a-run)",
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
  },
  async run({ $ }) {
    const response = await this.birchseek.retryRun({
      $,
      runId: this.runId,
    });
    $.export("$summary", `Retried run ${this.runId}`);
    return response;
  },
};
