=== BirchSeek ===
Contributors: birchseek
Tags: seo, llms.txt, ai crawlers, robots.txt, indexnow
Requires at least: 6.4
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

SEO checks while you write, llms.txt, robots.txt rules for AI crawlers, an IndexNow key file, and delivery of BirchSeek articles.

== Description ==

This plugin has two parts. The first part works on your site alone. The second part is for customers of BirchSeek, a paid service that writes SEO articles.

= Without an account =

**Checks next to the post.** A panel in the block editor and in the classic editor reads the post while you write:

* The width of the title and the meta description in pixels, and the words that Google cuts on a computer and on a phone.
* Headings that skip a level, and images without alt text.
* The number of links to your own pages and to other sites.
* Sentences that have a number and no link to a source.
* The number of words.

**SEO title, meta description and social tags.** Write them in the panel and the plugin prints them. When Yoast SEO, Rank Math, All in One SEO, SEOPress or The SEO Framework is active, the plugin leaves these tags to it, and the panel checks the title and description of the saved page.

**llms.txt.** Select pages and posts, and the plugin serves a list of them at `/llms.txt`. It is off until you turn it on.

**Rules for AI crawlers.** Block crawlers such as GPTBot, ClaudeBot or PerplexityBot one at a time in the robots.txt that WordPress makes. The screen says what each crawler does and what you lose with a block. The plugin adds nothing until you choose.

**IndexNow key file.** The plugin serves your key at `/<key>.txt`. It does not send your pages to IndexNow.

The plugin tells you when a real robots.txt or llms.txt file on the server is used in place of these settings.

= With a BirchSeek account =

[BirchSeek](https://birchseek.com) writes SEO articles and checks each factual claim against the page it cites. It delivers an article as a draft through the WordPress REST API, with an application password that you approve. Delivery needs a paid BirchSeek plan.

BirchSeek can deliver without this plugin. The plugin adds:

* A screen that shows if the connection can work, and a button that opens the form in BirchSeek with the address of your site.
* The structured data (JSON-LD) of each article in the head of its page.
* The SEO title, description and social tags of an article on a site without an SEO plugin.
* The Yoast SEO fields of pages and custom post types, open to the REST API for users who can edit the post.

= Source code =

The scripts in the plugin are the source files. There is no build step. Development is at [github.com/birchseek/integrations](https://github.com/birchseek/integrations/tree/main/wordpress).

== External services ==

The plugin sends no request to another server. It has no tracking.

The Connection screen has links to BirchSeek (birchseek.com). They open only when you click them:

* **Connect** opens birchseek.com in a new tab, with the address of your site in the link. BirchSeek uses the address to fill in its form.
* **Setup guide** opens the documentation.

After you connect, the BirchSeek service signs in to your site with the application password that you approved. It reads your post types, authors, categories, tags and SEO plugin, and it writes posts and images. This uses the REST API of WordPress. To stop it, revoke the application password under Users > Profile.

BirchSeek is provided by BirchSeek: [terms of service](https://birchseek.com/terms-of-service/), [privacy policy](https://birchseek.com/privacy-policy/).

The AI crawlers screen has links to the documentation of each crawler on the site of its maker. They open only when you click them.

== Installation ==

1. In wp-admin, open Plugins > Add New, search for "BirchSeek", install and activate it.
2. Open a post. In the block editor, click the BirchSeek icon at the top right. In the classic editor, find the "BirchSeek checks" box below the text.
3. For llms.txt, the AI crawlers, the IndexNow key and the connection, open Settings > BirchSeek.

== Frequently Asked Questions ==

= Do I need a BirchSeek account? =

No. An account is necessary only to receive articles from BirchSeek.

= Can I use it with my SEO plugin? =

Yes. The plugin finds Yoast SEO, Rank Math, All in One SEO, SEOPress and The SEO Framework, and does not print a title, description or social tags next to them. For another SEO plugin, turn the tags off with one line:

`add_filter( 'birchseek_print_seo_tags', '__return_false' );`

= Why does my robots.txt or llms.txt not change? =

A real file with that name on the server is sent before WordPress runs. The settings screen shows its path. Delete or rename the file to use the settings. A page cache can also keep an old copy.

= Does a block in robots.txt stop a crawler? =

Only a crawler that obeys robots.txt. The screen marks the crawlers whose makers do not promise that.

= Where do the width limits come from? =

Google does not publish limits. The plugin uses 600 pixels for a title on a computer, two lines of 358 pixels on a phone, and 990 and 680 pixels for a description. Google can also show another title than yours.

= Does it work on a multisite network? =

Yes. Each site has its own settings. In a network with sites in folders, crawlers read only the robots.txt of the main site.

= What happens when I delete the plugin? =

It deletes its settings and its fields on each site of the network. Your posts stay as they are. The SEO titles, descriptions and structured data that this plugin printed are gone.

== Screenshots ==

1. The checks next to a post in the block editor.
2. What a connection to BirchSeek needs, and which part is missing.
3. The rules for AI crawlers.
4. The pages and posts in llms.txt.
5. The checks in the classic editor.

== Changelog ==

= 1.0.0 =
* First release.
