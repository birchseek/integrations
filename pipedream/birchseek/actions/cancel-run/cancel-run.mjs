import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-cancel-run",
  name: "Cancel Run",
  description: "Stop a run for good. The credits of a run whose research started are not returned. Use **List Runs** to find the run. [See the documentation](https://birchseek.com/docs/api/#routes)",
  version: "0.0.1",
  type: "action",
  ai: "optimized",
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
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
    const response = await this.birchseek.cancelRun({
      $,
      runId: this.runId,
    });
    $.export("$summary", `Cancelled run ${this.runId}`);
    return response;
  },
};
