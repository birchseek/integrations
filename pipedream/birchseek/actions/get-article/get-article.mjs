import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-get-article",
  name: "Get Article",
  description: "Get an article's details, scores and claim counts, and its text as Markdown and HTML. The text is the current revision. Images, video and the source list are added when the article is published. Use **List Article Claims** for the source of each fact. [See the documentation](https://birchseek.com/docs/api/#read-articles-and-results)",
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
    articleId: {
      propDefinition: [
        birchseek,
        "articleId",
        (c) => ({
          projectId: c.projectId,
        }),
      ],
    },
    includeBody: {
      type: "boolean",
      label: "Include Text",
      description: "Set to `false` to leave the text out, e.g. `true`. Defaults to `true`.",
      default: true,
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.birchseek.getArticle({
      $,
      articleId: this.articleId,
      params: {
        include_body: this.includeBody,
      },
    });
    const { article } = response;
    $.export("$summary", `Got the article "${article.title ?? article.primary_keyword}"`);
    return response;
  },
};
