<?php
/**
 * Removes the options and the post meta of the plugin, on each site of a network.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

require_once __DIR__ . '/includes/options.php';
require_once __DIR__ . '/includes/class-article-meta.php';

/**
 * Cleans the current site.
 */
function delete_site_data(): void {
	delete_option( OPTION_INDEXNOW_KEY );
	delete_option( OPTION_LLMS_TXT );
	delete_option( OPTION_BLOCKED_CRAWLERS );
	foreach ( array( Article_Meta::TITLE, Article_Meta::DESCRIPTION, Article_Meta::KEYWORD, Article_Meta::SOCIAL_IMAGE, Article_Meta::SCHEMA ) as $key ) {
		delete_post_meta_by_key( $key );
	}
}

if ( is_multisite() ) {
	$birchseek_sites = get_sites(
		array(
			'fields' => 'ids',
			'number' => 0,
		)
	);
	foreach ( $birchseek_sites as $birchseek_site ) {
		switch_to_blog( $birchseek_site );
		delete_site_data();
		restore_current_blog();
	}
} else {
	delete_site_data();
}
