# BirchSeek for Make

A custom app for [Make](https://www.make.com) on the [BirchSeek REST API](https://birchseek.com/docs/api/).
You need a paid BirchSeek plan.

| Module | Type |
| --- | --- |
| Watch published articles | Instant trigger |
| Start an article | Action |
| Get an article | Action |
| Search articles | Search |
| List article claims, List article results | Search |
| Get a run, Search runs | Action, search |
| Approve a gate, Reject a gate, Retry a run, Cancel a run | Action |
| Add keywords to a project, Search keywords | Action, search |
| List projects, Get a project | Search, action |
| Make an API call | Universal |

`app/` has the app in the local format of the
[Make Apps Editor for VS Code](https://developers.make.com/custom-apps-documentation/get-started/choose-how-to-build-your-custom-app/apps-sdk/local-development-for-apps).
To deploy it, right-click `app/makecomapp.json` and select **Deploy to Make**.

## The trigger

Make gives a custom app the parsed body of a webhook and not its bytes, so the app cannot check the
signature of BirchSeek. The trigger takes only the ID of the article from the delivery. Then it reads
the article from the BirchSeek API with your token. A false delivery can thus show you one of your own
articles, and never other content. A test event does not start a scenario.

The article from the API has the text, the details, the scores and the claim counts. It has no images,
video or source list: BirchSeek adds those when it publishes.

## Articles that wait for approval

There is no trigger for them: the API does not give the time at which a run starts to wait, and Make
needs a time or a number to know what is new. Use **Search runs** with the status *Awaiting approval* in
a scenario that runs on a schedule.

## Tests

`npm test` checks the references, the fields, and each request against the public OpenAPI document.
`node test/live.js` runs each module against a BirchSeek test server. The file says how.

MIT license.
