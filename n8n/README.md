# n8n-nodes-birchseek

[n8n](https://n8n.io) community nodes for [BirchSeek](https://birchseek.com), which writes SEO
articles and checks each claim against its source.

- **BirchSeek** starts articles, approves or rejects their gates, adds keywords, and reads articles,
  claims and search results. An AI agent can use it as a tool.
- **BirchSeek Trigger** starts a workflow when BirchSeek publishes an article.

You need a paid BirchSeek plan. The nodes have no dependencies, and they send requests to
`api.birchseek.com` only.

## Install

In n8n, open **Settings > Community nodes > Install** and enter `n8n-nodes-birchseek`. The
[n8n guide](https://docs.n8n.io/integrations/community-nodes/installation/) has more ways.

Tested with n8n 1.123 and 2.50.

## BirchSeek node

### Set up the node

1. In BirchSeek, open **Settings > Account > API tokens** and make a token. Select only the scopes
   that you need.
2. In n8n, make a **BirchSeek API** credential with the token.

### Operations

| Resource | Operation | Scope |
| --- | --- | --- |
| Project | Get, Get Many | `projects:read` |
| Keyword | Get Many | `projects:read` |
| Keyword | Add | `projects:write` |
| Article | Get, Get Many, Get Claims, Get Results | `projects:read` |
| Run | Get, Get Many | `pipeline:read` |
| Run | Start, Retry, Cancel | `pipeline:write` |
| Run | Approve Gate, Reject Gate | `approve`, and `publish` to approve the publish gate |

Start and Add cost [credits](https://birchseek.com/pricing/#credit-costs). To add keywords costs 1
credit for each started 50 new keywords.

A run is the production of one article. It waits at four gates: topic, brief, draft and publish.
**Run: Get** returns `next_action`, which names the one action that takes the run further.

When n8n tries a start again in the same execution, BirchSeek returns the first run and you pay once.
To get the same protection in different executions, set **Idempotency Key** to a value of your own,
for example the ID of a row.

### Example: one article each week

1. **Schedule Trigger**
2. **BirchSeek**, Keyword: Get Many, **Limit** 1, **Status** *Suggested*
3. **BirchSeek**, Run: Start, **Write About** *A Keyword From the List*, **Keyword ID** `{{ $json.id }}`

Then approve the gates in BirchSeek or in a second workflow.

## BirchSeek Trigger node

### Set up the trigger

1. Add the **BirchSeek Trigger** node to a workflow and copy its **production URL**.
2. In BirchSeek, open **Connectors**, add a **Webhook** connector and paste the URL. BirchSeek shows
   the signing secret once.
3. In the node, make a **BirchSeek Webhook API** credential with that secret.
4. Activate the workflow. Click **Send a test** in BirchSeek.

To build the workflow with sample data, put the **test URL** in the connector form, click **Listen for
test event** in n8n, and **Send test event** in BirchSeek.

### Output

One item for each article:

| Field | |
| --- | --- |
| `id` | the key of the article. A later delivery with the same id is an update |
| `title`, `slug`, `excerpt`, `tags`, `author`, `locale` | texts of the article |
| `html`, `markdown` | the body, with its sources |
| `meta.title`, `meta.description` | the SEO title and description |
| `featured_image`, `images`, `video` | media with addresses, alt texts and sizes |
| `citations`, `faq`, `schema` | sources, questions and the JSON-LD graph |
| `publish_date`, `updated_date`, `published_at` | dates |
| `site`, `deliveryId`, `test` | the project, the delivery, and `true` for a test event |

The [webhook reference](https://birchseek.com/docs/webhook/) has all fields.

### Options

- **Public URL**: the address that the article gets when this workflow publishes it at once, for
  example `https://example.com/blog/{slug}`. BirchSeek then checks that the page is live and in search
  results. Without it, BirchSeek records a draft.
- **Run on Test Events**: starts the active workflow for a test event too.

### What the trigger checks

It refuses a delivery with a wrong signature, or one older than 5 minutes, with `401`. BirchSeek sends
a delivery again when it gets no answer: the node answers it and does not start the workflow a second
time. It remembers the last 100.

### Example: a draft in WordPress

1. **BirchSeek Trigger**
2. **WordPress**, operation *Create a post*: **Title** `{{ $json.title }}`, **Content**
   `{{ $json.html }}`, **Slug** `{{ $json.slug }}`, **Status** *Draft*
3. **Slack**, operation *Send a message*: `New draft: {{ $('BirchSeek Trigger').item.json.title }}`

## Help

Open an [issue](https://github.com/birchseek/integrations/issues) or write to contact@birchseek.com.

MIT license.
