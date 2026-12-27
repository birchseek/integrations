# BirchSeek for Pipedream

`birchseek/` goes to `components/birchseek/` in
[PipedreamHQ/pipedream](https://github.com/PipedreamHQ/pipedream). It has the app file, 14 actions and 2
sources on the [BirchSeek REST API](https://birchseek.com/docs/api/). You need a paid BirchSeek plan.

Both sources poll. The BirchSeek API has no route to subscribe a webhook, and Pipedream wants a source
to register its own.

`node test/live.mjs FOLDER` runs each action and source against a BirchSeek test server. The file says
how. `store/listing.md` has the steps to contribute the components.

MIT license.
