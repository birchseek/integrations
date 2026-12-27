import common from "../common/polling.mjs";
import sampleEmit from "./test-event.mjs";

const FIRST_RUN_LIMIT = 25;

export default {
  ...common,
  key: "birchseek-new-article-published",
  name: "New Article Published",
  description: "Emit new event when an article is published. [See the documentation](https://birchseek.com/docs/api/#read-articles-and-results)",
  version: "0.0.1",
  type: "source",
  dedupe: "unique",
  methods: {
    _getLastPublished() {
      return this.db.get("lastPublished");
    },
    _setLastPublished(time) {
      this.db.set("lastPublished", time);
    },
    generateMeta(article) {
      return {
        id: article.id,
        summary: `New article: ${article.title ?? article.primary_keyword}`,
        ts: Date.parse(article.published_at),
      };
    },
  },
  async run() {
    const last = this._getLastPublished();
    const articles = await this.birchseek.getPaginatedItems({
      method: "listArticles",
      key: "articles",
      projectId: this.projectId,
      params: {
        status: "published",
        date_field: "published",
        // The API filters by day, so the time is compared below.
        from: last && new Date(last).toISOString()
          .slice(0, 10),
      },
      max: last
        ? Infinity
        : FIRST_RUN_LIMIT,
    });

    const fresh = articles
      .map((article) => ({
        article,
        time: Date.parse(article.published_at),
      }))
      // An article with the same time as the last one can be new. Its ID removes the duplicate.
      .filter(({ time }) => !last || time >= last)
      .sort((a, b) => a.time - b.time);
    if (!fresh.length) return;

    for (const { article } of fresh) {
      this.$emit(article, this.generateMeta(article));
    }
    this._setLastPublished(fresh[fresh.length - 1].time);
  },
  sampleEmit,
};
