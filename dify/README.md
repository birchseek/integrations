# BirchSeek

Tools for [BirchSeek](https://birchseek.com), which writes SEO articles and checks each claim against
its source. Start an article from a workflow or an agent, approve the brief and the draft, and use the
finished text.

The plugin needs a BirchSeek account with a paid plan, and Dify 1.15.0 or later.

Source code: https://github.com/birchseek/integrations/tree/main/dify

## Setup

1. In BirchSeek, open **Settings > Account > API tokens** and make a token. Select the scopes of the
   tools that you use (see the table), and an expiry.
2. Copy the token. It starts with `bsk_mcp_` and is shown once.
3. In Dify, install the plugin, open BirchSeek under the tools, select **Authorize** and paste the token.

Dify must reach `https://api.birchseek.com` over HTTPS. The plugin connects to no other address.

## Tools

| Tool | Scope | Does |
| --- | --- | --- |
| List projects | `projects:read` | gives the project IDs that the other tools need |
| List keywords | `pipeline:read` | the keywords of a project, best first |
| Add keywords | `pipeline:write` | adds up to 500 keywords. Costs 1 credit for each started 50 new ones |
| Start an article | `pipeline:write` | starts the research and writing of one article. Costs 28 credits |
| Get a run | `pipeline:read` | the state of the run and what takes it further |
| Approve a gate | `approve`, and `publish` to publish | approves the topic, the brief, the draft or the publish |
| Reject a gate | `approve` | sends the brief or the draft back with a note, or cancels the run |
| List connectors | `projects:read` | the places a project publishes to |
| List articles | `pipeline:read` | the articles of a project, newest first |
| Get an article | `pipeline:read` | one article with its scores, claims and text |

An article is a run with four gates: topic, brief, draft and publish. Each gate waits for an approval.
Approving the publish gate puts the article on your site. If an agent uses the tools, leave the `publish`
scope off the token, so that a person publishes in BirchSeek.

## Usage in a workflow

1. **Start an article** with a project ID and a topic. Set **Idempotency key** to
   `sys.workflow_run_id`, so that a second try of the same run is not paid again.
2. Keep the output `run_id`. The research and the writing take several minutes, so ask for the state in a
   later workflow, for example on a schedule.
3. **Get a run** gives `next_action` and `gate`. Branch on them:

| `next_action` | Do this |
| --- | --- |
| `wait` | ask again in a few minutes |
| `approve_gate` | show the brief or the draft to a person, then use **Approve a gate** or **Reject a gate** |
| `reject_gate` | use **Reject a gate** with a note |
| `retry_run`, `resolve_claims`, `edit_draft`, `edit_brief`, `blocked` | open the run in BirchSeek. `reason` says why |
| `done` | the run is complete. **Get an article** gives the text |

Start, get, approve and reject have the outputs `run_id`, `status`, `next_action`, `gate`, `reason` and
`article_id`. **Get an article** has `title`, `url` and `markdown`. Each tool also gives the full answer
as `json`.

A gate that a check blocks answers with one failing check on each line, for example a claim with no
source. A token makes at most 600 calls an hour.

## Usage with an agent

Add the tools to the agent and tell it which project to use. The agent calls **Get a run** after each step
and does what `next_action` says.

## Help

Write to contact@birchseek.com or open an [issue](https://github.com/birchseek/integrations/issues). The
[API reference](https://birchseek.com/docs/api/) has each field. What the plugin sends is in
[PRIVACY.md](PRIVACY.md). MIT license.
