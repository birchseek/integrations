# BirchSeek for WordPress

The plugin is in `birchseek/`. It has no build step. `birchseek/readme.txt` says what it does.

- `./build.sh` writes the package to `dist/`.
- `node --test tests/checks.test.mjs` tests the editor checks.
- `wp eval-file tests/site.php` tests the PHP parts in a test site.
- `node tests/delivery.mjs <site url> <user> <application password>` delivers an article to a test
  site that has a public post type `guide` with the REST base `guides`, and reads the public page.
- `store/` has the texts and images for WordPress.org.

License: GPL-2.0-or-later.
