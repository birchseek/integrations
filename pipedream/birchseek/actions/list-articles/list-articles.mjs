import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-list-articles",
  name: "List Articles",
  description: "List a project's articles, newest first, with their state, dates and address. Use **Get Article** for the text of one. [See the documentation](https://birchseek.com/docs/api/#read-articles-and-results)",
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
    search: {
      type: "string",
      label: "Search",
      description: "Text in the title, keyword or slug, e.g. `crm`.",
      optional: true,
    },
    state: {
      propDefinition: [
        birchseek,
        "articleState",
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
    const articles = await this.birchseek.getPaginatedItems({
      $,
      method: "listArticles",
      key: "articles",
      projectId: this.projectId,
      params: {
        search: this.search,
        status: this.state,
      },
      max: this.maxResults,
    });
    $.export("$summary", `Found ${articles.length} article${articles.length === 1
      ? ""
      : "s"}`);
    return articles;
  },
};
