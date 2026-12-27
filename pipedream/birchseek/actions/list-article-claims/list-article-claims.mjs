import birchseek from "../../birchseek.app.mjs";

export default {
  key: "birchseek-list-article-claims",
  name: "List Article Claims",
  description: "List the factual claims of an article, each with its source and the result of its check. A claim that is not `verified` or `cut` keeps the `draft_review` gate closed. [See the documentation](https://birchseek.com/docs/api/#routes)",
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
  },
  async run({ $ }) {
    const { claims } = await this.birchseek.listArticleClaims({
      $,
      articleId: this.articleId,
    });
    $.export("$summary", `Found ${claims.length} claim${claims.length === 1
      ? ""
      : "s"}`);
    return claims;
  },
};
