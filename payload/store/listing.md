# Payload plugin listings

Payload has no plugin form. Its docs tell makers to put the GitHub topic `payload-plugin` on the repository:
https://payloadcms.com/docs/plugins/build-your-own. The community directories read that topic and npm.

| Place | How it lists |
| --- | --- |
| https://github.com/topics/payload-plugin | the topic of this repository |
| https://payloaddirectory.dev | reads the topic, or a manual submission |
| https://plugins.arevodigital.dk | the link "Submit Plugin" |

| Field | Text |
| --- | --- |
| Name | BirchSeek |
| npm package | `@birchseek/payload-plugin` |
| Repository | https://github.com/birchseek/integrations/tree/main/payload |
| Short description | Checks the SEO of an entry while you write it in Payload, and receives articles from BirchSeek as drafts. |
| Category | SEO |
| Payload version | 3.62 and newer |
| Screenshot | `entry.png` |

## Tests

`npm test` runs the unit tests. `test/run.sh` runs the plugin in a real Payload three times (drafts,
publishing at once, and a collection without drafts), sends the delivery suite, reads the entries and
checks the edit view in a browser. With `POSTGRES` it uses Postgres in place of SQLite.
