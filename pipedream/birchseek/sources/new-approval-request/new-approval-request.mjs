import common from "../common/polling.mjs";
import sampleEmit from "./test-event.mjs";

export default {
  ...common,
  key: "birchseek-new-approval-request",
  name: "New Approval Request",
  description: "Emit new event when an article waits for the approval of its topic, brief, draft or publishing. [See the documentation](https://birchseek.com/docs/api/#follow-a-run)",
  version: "0.0.1",
  type: "source",
  dedupe: "unique",
  methods: {
    generateMeta({
      run, next_action: nextAction,
    }) {
      return {
        // A gate that opens again after a rejection has a new step ID.
        id: nextAction.step_id,
        summary: `Run ${run.id} waits at ${nextAction.gate}`,
        ts: Date.now(),
      };
    },
  },
  async run() {
    const runs = await this.birchseek.getPaginatedItems({
      method: "listRuns",
      key: "runs",
      projectId: this.projectId,
      params: {
        status: "awaiting_approval",
      },
    });

    for (const { id: runId } of runs) {
      const {
        run, next_action: nextAction,
      } = await this.birchseek.getRun({
        runId,
      });
      // The run can move on between the two requests.
      if (!nextAction.step_id) continue;
      const event = {
        run,
        next_action: nextAction,
      };
      this.$emit(event, this.generateMeta(event));
    }
  },
  sampleEmit,
};
