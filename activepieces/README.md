# BirchSeek for Activepieces

An [Activepieces](https://www.activepieces.com) piece for [BirchSeek](https://birchseek.com), which writes SEO
articles and checks each claim against its source. You need a paid BirchSeek plan to start articles.

| Part | Name | Token scope |
| --- | --- | --- |
| Trigger | New Published Article | `projects:read`, `pipeline:read` |
| Trigger | New Approval Request | `pipeline:read`, `projects:read` |
| Action | Start Article | `projects:read`, `pipeline:write` |
| Action | Approve Article Step | `projects:read`, `pipeline:read`, `approve`, and `publish` to publish |
| Action | Add Keywords | `projects:read`, `pipeline:write` |
| Action | Find Article | `projects:read`, `pipeline:read` |
| Action | Find Project | `projects:read` |
| Action | Custom API Call | the scope of the [request](https://birchseek.com/docs/api/) |

Start Article and Add Keywords cost [credits](https://birchseek.com/pricing/#credit-costs).

## Install

A platform admin opens the pieces page of Activepieces, selects **Install Piece**, then **NPM**, and enters
`@birchseek/piece-birchseek`.

## Connect

1. In BirchSeek, open **Settings > Account > API tokens** and make a token with the scopes of the parts that
   you use.
2. In Activepieces, add a BirchSeek connection and paste the token.

Both triggers poll.

## Example: approve each brief from chat

1. **New Approval Request**, **Gate** *Brief*
2. An approval step of your chat piece, with the **Title** and the **Run URL** of the trigger
3. **Approve Article Step**, with the **Run ID** and the **Gate Key** of the trigger

## Develop

```sh
npm install
npm test
./test/run.sh 0.95.0
```

`test/run.sh` installs the package in a local Activepieces in Docker. Two flows then use each trigger and action,
except Custom API Call, against a stand-in for the BirchSeek API.

MIT license.
