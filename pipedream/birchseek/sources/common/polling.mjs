import { DEFAULT_POLLING_SOURCE_TIMER_INTERVAL } from "@pipedream/platform";
import birchseek from "../../birchseek.app.mjs";

export default {
  props: {
    birchseek,
    db: "$.service.db",
    timer: {
      type: "$.interface.timer",
      default: {
        intervalSeconds: DEFAULT_POLLING_SOURCE_TIMER_INTERVAL,
      },
    },
    projectId: {
      propDefinition: [
        birchseek,
        "projectId",
      ],
      description: "The ID of the project to watch, e.g. `0199f0c8-1111-7000-8000-000000000001`. Use **List Projects** to find it (the `id` field).",
    },
  },
};
