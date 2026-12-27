import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-reject-gate",
  name: "Reject Gate",
  description: "Reject the gate where a run waits. `brief_approval` does the research again and `draft_review` writes the draft again, both with your note. `topic_approval` and `publish_approval` cancel the run for good. Use **Get Run** first to see which gate waits. [See the documentation](https://birchseek.com/docs/api/#approve-or-reject-a-gate)",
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
    gate: {
      propDefinition: [
        birchseek,
        "gate",
      ],
    },
    note: {
      propDefinition: [
        birchseek,
        "note",
      ],
      description: "What to change, at most 2,000 characters, e.g. `Add a section about prices.` Required for `brief_approval` and `draft_review`.",
    },
  },
  async run({ $ }) {
    const response = await this.birchseek.rejectGate({
      $,
      runId: this.runId,
      gate: this.gate,
      data: {
        note: this.note,
      },
    });
    $.export("$summary", `Rejected ${this.gate} of run ${this.runId}`);
    return response;
  },
};
