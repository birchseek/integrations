# WordPress.org plugin directory

The directory reads each field from `birchseek/readme.txt` and the header of `birchseek/birchseek.php`.
The images come from the SVN folder `assets/`.

## Fields

| Field | Text | Limit |
| --- | --- | --- |
| Name | BirchSeek | none |
| Slug | `birchseek` (from the name, fixed after approval) | |
| Short description | SEO checks while you write, llms.txt, robots.txt rules for AI crawlers, an IndexNow key file, and delivery of BirchSeek articles. | 150 characters, used 129 |
| Description, FAQ, installation, screenshots, changelog | `birchseek/readme.txt` | |
| Tags | seo, llms.txt, ai crawlers, robots.txt, indexnow | 5 |
| Author | BirchSeek, https://birchseek.com | |
| Plugin URI | https://birchseek.com/docs/wordpress/ | |
| License | GPL-2.0-or-later | |
| Requires | WordPress 6.4, PHP 7.4. Tested up to 7.2 | |
| Contributors | `birchseek` | |
| Support | The support forum on WordPress.org, contact@birchseek.com | |
| Terms, privacy | https://birchseek.com/terms-of-service/, https://birchseek.com/privacy-policy/ | |

`Contributors` must be the user name of the WordPress.org account. If the account has another name
than `birchseek`, change that line in `readme.txt` and build the package again.

## Overview for the submission form

BirchSeek checks a post while you write it (title and description width, headings, alt texts, links,
numbers without a source), serves llms.txt and an IndexNow key file, and adds rules for AI crawlers
to robots.txt. These functions are local and need no account. For customers of the BirchSeek service,
it also checks the connection and prints the SEO tags and structured data of delivered articles. The
plugin sends no request to another server.

## Test instructions for the reviewer

No account is necessary.

1. Activate the plugin and open a post. Click the BirchSeek icon at the top right of the block editor.
   Type a title, a number in a sentence and an H4 below an H2. The results change while you type.
2. Fill in "SEO title" and "Meta description", publish, and look at the source of the page.
3. Settings > BirchSeek > llms.txt: add a page, select "Serve llms.txt", save, open `/llms.txt`.
4. Settings > BirchSeek > AI crawlers: select GPTBot, save, open `/robots.txt`.
5. Settings > BirchSeek > IndexNow: save the key `0123456789abcdef`, open `/0123456789abcdef.txt`.
6. Settings > BirchSeek > Connection: the checks run in the site itself. "Connect" is a link to
   birchseek.com.

Delivery uses the core REST API with an application password. This request does the same as the
service:

```sh
curl -u "user:application password" -H "Content-Type: application/json" \
  -d '{"title":"Test","status":"publish","content":"<p>Text</p>","meta":{"_birchseek_schema":"{\"@context\":\"https://schema.org\",\"@type\":\"BlogPosting\"}"}}' \
  https://example.com/wp-json/wp/v2/posts
```

## Build

`./build.sh` writes `dist/birchseek.1.0.0.zip`.

## Steps

1. Make the WordPress.org account with an address on birchseek.com, because the plugin has the name of
   the company. Let mail from plugins@wordpress.org through.
2. Upload the package at https://wordpress.org/plugins/developers/add/ and check that the slug is
   `birchseek`. The slug can change once before the review.
3. Answer the review by mail. The page says 1 to 10 days.
4. After approval, check out `https://plugins.svn.wordpress.org/birchseek/`. Put the content of
   `birchseek/` in `trunk/` and in `tags/1.0.0/`, and the content of `store/assets/` in `assets/`.
   Set `svn:mime-type` to `image/png` on the PNG files. Commit.
5. Deploy the BirchSeek side after the plugin is live, because its docs tell people to search for the
   plugin in wp-admin.
