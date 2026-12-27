import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-list-connectors",
  name: "List Connectors",
  description: "List the places a project publishes to, with their IDs and status. Use it before **Approve Gate** on `publish_approval`, which accepts only a connector with the status `ok`. [See the documentation](https://birchseek.com/docs/api/#routes)",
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
  },
  async run({ $ }) {
    const { connectors } = await this.birchseek.listConnectors({
      $,
      projectId: this.projectId,
    });
    $.export("$summary", `Found ${connectors.length} connector${connectors.length === 1
      ? ""
      : "s"}`);
    return connectors;
  },
};
