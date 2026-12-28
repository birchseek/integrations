<?php
/**
 * Plugin Name:       BirchSeek
 * Plugin URI:        https://birchseek.com/docs/wordpress/
 * Description:       Checks a post while you write it, serves llms.txt, AI crawler rules and an IndexNow key file, and connects the site to BirchSeek.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      7.4
 * Author:            BirchSeek
 * Author URI:        https://birchseek.com
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       birchseek
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

const VERSION     = '1.0.0';
const PLUGIN_FILE = __FILE__;

require_once __DIR__ . '/includes/options.php';
require_once __DIR__ . '/includes/class-seo-plugin.php';
require_once __DIR__ . '/includes/class-article-meta.php';
require_once __DIR__ . '/includes/class-opening-heading.php';
require_once __DIR__ . '/includes/class-head-tags.php';
require_once __DIR__ . '/includes/class-yoast-fields.php';
require_once __DIR__ . '/includes/class-status-route.php';
require_once __DIR__ . '/includes/class-root-files.php';
require_once __DIR__ . '/includes/class-llms-txt.php';
require_once __DIR__ . '/includes/class-ai-crawlers.php';
require_once __DIR__ . '/includes/class-editor-panel.php';

Article_Meta::hook();
Opening_Heading::hook();
Head_Tags::hook();
Yoast_Fields::hook();
Status_Route::hook();
Root_Files::hook();
Ai_Crawlers::hook();
Editor_Panel::hook();

if ( is_admin() ) {
	require_once __DIR__ . '/includes/class-connection-checks.php';
	require_once __DIR__ . '/includes/class-settings-page.php';
	Settings_Page::hook();
}
