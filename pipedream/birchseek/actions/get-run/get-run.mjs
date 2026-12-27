import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-get-run",
  name: "Get Run",
  description: "Get the status of a run and its `next_action`, the one move that takes it further. When `next_action.kind` is `wait`, ask again in a few minutes. When it is `approve_gate`, use **Approve Gate** or **Reject Gate** with `next_action.gate`. [See the documentation](https://birchseek.com/docs/api/#follow-a-run)",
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
    const response = await this.birchseek.getRun({
      $,
      runId: this.runId,
    });
    $.export("$summary", `Run ${this.runId} is ${response.run.status}, next action: ${response.next_action.kind}`);
    return response;
  },
};
