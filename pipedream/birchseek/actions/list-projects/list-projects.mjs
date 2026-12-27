import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-list-projects",
  name: "List Projects",
  description: "List the projects that the token can reach, with their IDs, names and domains. Use it first: most other tools need a project ID. [See the documentation](https://birchseek.com/docs/api/#routes)",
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
  },
  async run({ $ }) {
    const { projects } = await this.birchseek.listProjects({
      $,
    });
    $.export("$summary", `Found ${projects.length} project${projects.length === 1
      ? ""
      : "s"}`);
    return projects;
  },
};
