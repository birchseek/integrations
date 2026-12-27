# n8n-nodes-birchseek

An [n8n](https://n8n.io) community node for [BirchSeek](https://birchseek.com), which writes SEO
articles and checks each claim against its source. The trigger starts a workflow when BirchSeek
publishes an article, so that you can store it, translate it or announce it anywhere.

Article delivery needs a paid BirchSeek plan. The node makes no requests of its own and has no
dependencies.

## Install

In n8n, open **Settings > Community nodes > Install** and enter `n8n-nodes-birchseek`. The
[n8n guide](https://docs.n8n.io/integrations/community-nodes/installation/) has more ways.

Tested with n8n 1.123 and 2.50.

## Set up

1. Add the **BirchSeek Trigger** node to a workflow and copy its **production URL**.
2. In BirchSeek, open **Connectors**, add a **Webhook** connector and paste the URL. BirchSeek shows
   the signing secret once.
3. In the node, make a **BirchSeek Webhook API** credential with that secret.
4. Activate the workflow. Click **Send a test** in BirchSeek.

To build the workflow with sample data, put the **test URL** in the connector form, click **Listen for
test event** in n8n, and **Send test event** in BirchSeek.

## Output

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

## Options

- **Public URL**: the address that the article gets when this workflow publishes it at once, for
  example `https://example.com/blog/{slug}`. BirchSeek then checks that the page is live and in search
  results. Without it, BirchSeek records a draft.
- **Run on Test Events**: starts the active workflow for a test event too.

## What the node checks

It refuses a delivery with a wrong signature, or one older than 5 minutes, with `401`. BirchSeek sends
a delivery again when it gets no answer: the node answers it and does not start the workflow a second
time. It remembers the last 100.

## Example: a draft in WordPress

1. **BirchSeek Trigger**
2. **WordPress**, operation *Create a post*: **Title** `{{ $json.title }}`, **Content**
   `{{ $json.html }}`, **Slug** `{{ $json.slug }}`, **Status** *Draft*
3. **Slack**, operation *Send a message*: `New draft: {{ $('BirchSeek Trigger').item.json.title }}`

## Start articles and approve them from n8n

Use n8n's own **MCP Client** node. It needs no community package.

- **Server Transport**: HTTP Streamable
- **MCP Endpoint URL**: `https://api.birchseek.com/v1/mcp`
- **Authentication**: Bearer Auth, with an API token from **Settings > Account > API tokens** in
  BirchSeek

Then choose a tool, for example `list_projects`, `list_opportunities`, `add_keywords`,
`start_pipeline_run`, `get_pipeline_run` or `approve_gate`. The
[MCP reference](https://birchseek.com/docs/mcp/) lists the tools and the scopes that a token needs.

## Help

Open an [issue](https://github.com/birchseek/integrations/issues) or write to contact@birchseek.com.

MIT license.
