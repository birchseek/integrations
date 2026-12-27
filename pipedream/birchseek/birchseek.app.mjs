import { axios } from "@pipedream/platform";
import {
  ARTICLE_STATES,
  GATES,
  KEYWORD_STATUSES,
  PAGE_SIZE,
  RUN_STATUSES,
} from "./common/constants.mjs";

export default {
  type: "app",
  app: "birchseek",
  propDefinitions: {
    projectId: {
      type: "string",
      label: "Project ID",
      description: "The ID of the project, e.g. `0199f0c8-1111-7000-8000-000000000001`. Use **List Projects** to find it (the `id` field).",
      async options() {
        const { projects } = await this.listProjects();
        return projects.map(({
          id, name, domain,
        }) => ({
          label: `${name} (${domain})`,
          value: id,
        }));
      },
    },
    connectorId: {
      type: "string",
      label: "Connector ID",
      description: "The ID of the connector to publish to, e.g. `0199f0c8-1111-7000-8000-000000000009`. Use **List Connectors** to find it (the `id` field). Its `status` must be `ok`.",
      async options({ projectId }) {
        if (!projectId) return [];
        const { connectors } = await this.listConnectors({
          projectId,
        });
        return connectors
          .filter(({ status }) => status === "ok")
          .map(({
            id, name,
          }) => ({
            label: name,
            value: id,
          }));
      },
    },
    keywordId: {
      type: "string",
      label: "Keyword ID",
      description: "The ID of a keyword from the project's list, e.g. `0199f0c8-1111-7000-8000-000000000004`. Use **List Keywords** to find it (the `id` field). Its `agent_selectable` must be `true`.",
      async options({
        projectId, prevContext,
      }) {
        if (!projectId || prevContext?.cursor === null) return [];
        const {
          opportunities, next_cursor: cursor,
        } = await this.listKeywords({
          projectId,
          params: {
            status: "suggested",
            limit: PAGE_SIZE,
            cursor: prevContext?.cursor,
          },
        });
        return {
          options: opportunities
            .filter(({ agent_selectable: selectable }) => selectable)
            .map(({
              id, phrase,
            }) => ({
              label: phrase,
              value: id,
            })),
          context: {
            cursor,
          },
        };
      },
    },
    articleId: {
      type: "string",
      label: "Article ID",
      description: "The ID of the article, e.g. `0199f0c8-1111-7000-8000-000000000002`. Use **List Articles** to find it (the `id` field).",
      async options({
        projectId, prevContext,
      }) {
        if (!projectId || prevContext?.cursor === null) return [];
        const {
          articles, next_cursor: cursor,
        } = await this.listArticles({
          projectId,
          params: {
            limit: PAGE_SIZE,
            cursor: prevContext?.cursor,
          },
        });
        return {
          options: articles.map(({
            id, title, primary_keyword: keyword,
          }) => ({
            label: title ?? keyword,
            value: id,
          })),
          context: {
            cursor,
          },
        };
      },
    },
    runId: {
      type: "string",
      label: "Run ID",
      description: "The ID of the run that writes the article, e.g. `0199f0c8-1111-7000-8000-000000000003`. Use **List Runs** to find it (the `id` field). **Start Article** returns it as `run.id`.",
      async options({
        projectId, prevContext,
      }) {
        if (!projectId || prevContext?.cursor === null) return [];
        const {
          runs, next_cursor: cursor,
        } = await this.listRuns({
          projectId,
          params: {
            limit: PAGE_SIZE,
            cursor: prevContext?.cursor,
          },
        });
        return {
          options: runs.map(({
            id, status, current_step: step, created_at: createdAt,
          }) => ({
            label: `${createdAt.slice(0, 16)} ${status} (${step})`,
            value: id,
          })),
          context: {
            cursor,
          },
        };
      },
    },
    gate: {
      type: "string",
      label: "Gate",
      description: "The step where the run waits. One of `topic_approval`, `brief_approval`, `draft_review`, `publish_approval`, e.g. `brief_approval`. **Get Run** returns it as `next_action.gate`.",
      options: GATES,
    },
    note: {
      type: "string",
      label: "Note",
      description: "A note of at most 2,000 characters, e.g. `Add a section about prices.`",
      optional: true,
    },
    maxResults: {
      type: "integer",
      label: "Max Results",
      description: "The maximum number of results to return, e.g. `50`. Defaults to `100`.",
      min: 1,
      default: 100,
      optional: true,
    },
    runStatus: {
      type: "string",
      label: "Status",
      description: `Only runs with this status. One of ${RUN_STATUSES.map((status) => `\`${status}\``).join(", ")}, e.g. \`awaiting_approval\`.`,
      options: RUN_STATUSES,
      optional: true,
    },
    articleState: {
      type: "string",
      label: "State",
      description: `Only articles in this state. One of ${ARTICLE_STATES.map((state) => `\`${state}\``).join(", ")}, e.g. \`published\`.`,
      options: ARTICLE_STATES,
      optional: true,
    },
    keywordStatus: {
      type: "string",
      label: "Status",
      description: `Only keywords with this status. One of ${KEYWORD_STATUSES.map((status) => `\`${status}\``).join(", ")}, e.g. \`suggested\`.`,
      options: KEYWORD_STATUSES,
      optional: true,
    },
  },
  methods: {
    _makeRequest({
      $ = this, headers, ...args
    } = {}) {
      return axios($, {
        baseURL: "https://api.birchseek.com/v1/api",
        headers: {
          Authorization: `Bearer ${this.$auth.api_token}`,
          ...headers,
        },
        ...args,
      });
    },
    listProjects(args) {
      return this._makeRequest({
        url: "/projects",
        ...args,
      });
    },
    listConnectors({
      projectId, ...args
    }) {
      return this._makeRequest({
        url: `/projects/${encodeURIComponent(projectId)}/connectors`,
        ...args,
      });
    },
    listKeywords({
      projectId, ...args
    }) {
      return this._makeRequest({
        url: `/projects/${encodeURIComponent(projectId)}/keywords`,
        ...args,
      });
    },
    addKeywords({
      projectId, ...args
    }) {
      return this._makeRequest({
        method: "POST",
        url: `/projects/${encodeURIComponent(projectId)}/keywords`,
        ...args,
      });
    },
    listArticles({
      projectId, ...args
    }) {
      return this._makeRequest({
        url: `/projects/${encodeURIComponent(projectId)}/articles`,
        ...args,
      });
    },
    getArticle({
      articleId, ...args
    }) {
      return this._makeRequest({
        url: `/articles/${encodeURIComponent(articleId)}`,
        ...args,
      });
    },
    listArticleClaims({
      articleId, ...args
    }) {
      return this._makeRequest({
        url: `/articles/${encodeURIComponent(articleId)}/claims`,
        ...args,
      });
    },
    listRuns({
      projectId, ...args
    }) {
      return this._makeRequest({
        url: `/projects/${encodeURIComponent(projectId)}/runs`,
        ...args,
      });
    },
    startRun({
      projectId, ...args
    }) {
      return this._makeRequest({
        method: "POST",
        url: `/projects/${encodeURIComponent(projectId)}/runs`,
        ...args,
      });
    },
    getRun({
      runId, ...args
    }) {
      return this._makeRequest({
        url: `/runs/${encodeURIComponent(runId)}`,
        ...args,
      });
    },
    approveGate({
      runId, gate, ...args
    }) {
      return this._makeRequest({
        method: "POST",
        url: `/runs/${encodeURIComponent(runId)}/gates/${gate}/approve`,
        ...args,
      });
    },
    rejectGate({
      runId, gate, ...args
    }) {
      return this._makeRequest({
        method: "POST",
        url: `/runs/${encodeURIComponent(runId)}/gates/${gate}/reject`,
        ...args,
      });
    },
    retryRun({
      runId, ...args
    }) {
      return this._makeRequest({
        method: "POST",
        url: `/runs/${encodeURIComponent(runId)}/retry`,
        ...args,
      });
    },
    cancelRun({
      runId, ...args
    }) {
      return this._makeRequest({
        method: "POST",
        url: `/runs/${encodeURIComponent(runId)}/cancel`,
        ...args,
      });
    },
    async getPaginatedItems({
      method, key, params, max = Infinity, ...args
    }) {
      const items = [];
      let cursor;
      do {
        const page = await this[method]({
          ...args,
          params: {
            ...params,
            cursor,
            limit: Math.min(PAGE_SIZE, max - items.length),
          },
        });
        items.push(...page[key]);
        cursor = page.next_cursor;
      } while (cursor && items.length < max);
      return items;
    },
  },
};
