# drupal.org

The project lives on drupal.org, not in this repository: its code goes to
`git.drupalcode.org/project/birchseek`. The rules below were read on 2026-12-27.

The name `birchseek` was free on that day.

## Form: https://www.drupal.org/project/add, "Module project"

| Field | Text |
| --- | --- |
| Name | BirchSeek |
| Project type | Full project |
| Short name | birchseek (permanent) |
| Maintenance status | Actively maintained |
| Development status | Under active development |
| Module categories (3 at most) | Content Editing Experience, Integrations, Search Engine Optimization (SEO) |
| Ecosystem | Empty |
| Supporting organization | BirchSeek |
| Homepage | https://birchseek.com |
| Documentation | https://git.drupalcode.org/project/birchseek/-/blob/1.0.x/README.md |
| License | GPL-2.0-or-later (drupal.org sets it) |
| Images | `screenshot-1-connection.png`, `screenshot-2-content-type-and-fields.png`, `screenshot-3-edit.png`, `screenshot-4-page.png` |

The logo is `logo.png` in the module: 512 x 512 px, square corners, under 10 KB. The Project Browser
takes it from the default branch.

### Summary (200 characters at most, "Edit summary" above the description)

Receives SEO articles from BirchSeek and saves them as content, with images, tags, meta tags and structured data. Needs a paid BirchSeek plan.

### Description

```html
<p>BirchSeek writes SEO articles and checks each factual claim against the page it cites. This module receives each approved article and saves it as Drupal content.</p>

<h3 id="module-project--features">Features</h3>
<ul>
<li>You select the content type and the fields: text, summary, image, tags and meta tags. An image field and a media field both work.</li>
<li>Copies the images of the article into your public files, with their alt text.</li>
<li>Makes the taxonomy terms that do not exist yet.</li>
<li>Sets a URL alias from your pattern, for example <code>/blog/{slug}</code>.</li>
<li>Adds the structured data (JSON-LD) to the head of the article page.</li>
<li>Works with Content Moderation. New content is unpublished by default.</li>
<li>When BirchSeek refreshes an article, the module saves a new revision. It keeps the status, author, alias and tags that you set.</li>
</ul>
<p>Each delivery must have a valid signature. JSON:API can stay read-only, and BirchSeek needs no user account on your site.</p>

<h3 id="module-project--post-installation">Post-Installation</h3>
<p>Go to <em>Configuration &gt; Web services &gt; BirchSeek</em>. The page has the endpoint URL for BirchSeek, the field for the signing secret, and the content settings.</p>

<h3 id="module-project--additional-requirements">Additional Requirements</h3>
<p>A BirchSeek account with a paid plan. See the <a href="https://birchseek.com/pricing/">prices</a>. Your site must use https.</p>
<p>The module gets images from api.birchseek.com. It makes no other external request and has no tracking.</p>

<h3 id="module-project--recommended-libraries">Recommended modules/libraries</h3>
<p><a href="https://www.drupal.org/project/metatag">Metatag</a>: the module saves the SEO title, description and social image in its field. Without it, the page gets these tags directly.</p>

<h3 id="module-project--similar-projects">Similar projects</h3>
<p>BirchSeek can also write to Drupal through JSON:API, with no module. See the <a href="https://birchseek.com/docs/drupal/">Drupal connector</a>. Use it when you cannot install modules.</p>
```

## Release notes for 1.0.0

The first release. Drupal 10.5, 11.2 and 12.

## Test without a BirchSeek account

Save a secret such as `whsec_test` in the settings, then send a signed article with Node.js 20 or later:

```sh
git clone https://github.com/birchseek/integrations && cd integrations
node tools/deliver.mjs --url https://YOUR-SITE/birchseek/deliver --secret whsec_test --event article
```

## Steps

1. Sign in on drupal.org. Under **Edit > Git access**, accept the Git terms and add an SSH key.
2. Add the project with the text above. This makes the empty repository.
3. From the root of this repository, copy the module to it and push:

   ```sh
   git clone git@git.drupal.org:project/birchseek.git ../drupal-birchseek
   git archive HEAD:drupal | tar x -C ../drupal-birchseek
   cd ../drupal-birchseek
   git checkout -b 1.0.x && git add -A && git commit -m "feat: BirchSeek module"
   git push -u origin 1.0.x
   ```

4. The pipeline in `.gitlab-ci.yml` starts. When it is green, set `1.0.x` as the default branch, then
   push the tag: `git tag 1.0.0 && git push origin 1.0.0`.
5. On the project page, **Add new release**, select the tag `1.0.0` and paste the release notes.
6. Security coverage: a new maintainer must apply one time in the
   [queue](https://www.drupal.org/project/projectapplications). Until it is granted, the project page
   shows that the module is not covered by the security advisory policy.

## Package

`git archive --format=zip --prefix=birchseek/ -o drupal/dist/birchseek-1.0.0.zip HEAD:drupal` in the
root of this repository makes `drupal/dist/birchseek-1.0.0.zip`. drupal.org makes its own package from
the tag.
