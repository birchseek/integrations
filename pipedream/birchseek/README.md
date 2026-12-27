# Overview

BirchSeek writes SEO articles for a website and checks each factual claim against the page it cites. Its API starts an article, approves or rejects the topic, brief, draft and publish steps, adds keywords, and reads articles, claims and Google Search Console results. A paid BirchSeek plan is necessary.

# Example Use Cases

- **Articles from a spreadsheet**: Start an article for each new row, with the ID of the row as the idempotency key, so that a workflow that runs again does not pay twice.

- **Approvals in chat**: Send a message when an article waits for approval, and approve the brief after a person answers.

- **Announce new articles**: Post the title and the address of each published article to a chat or a newsletter tool.

# Getting Started

1. In BirchSeek, open **Settings > Account > API tokens**.
2. Create a token with the scopes that your workflow needs. The [documentation](https://birchseek.com/docs/api/) lists the scope of each request.
3. Copy the token. BirchSeek shows it once.
4. Paste it when you connect BirchSeek in Pipedream.

# Troubleshooting

- **403 insufficient_scope**: The token does not have the scope of the request. Create a new token with that scope. To publish, the token needs both `approve` and `publish`.
- **402**: The account needs a plan or more credits.
- **409 gates_not_green**: The draft does not pass the quality checks. The message lists each check that fails.
