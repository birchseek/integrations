<?php
/**
 * The SEO plugin that writes the title, description and social tags.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Finds the active SEO plugin.
 */
final class Seo_Plugin {

	/**
	 * The constant each plugin defines, its name, and the post meta key of its description.
	 * All in One SEO keeps its descriptions in its own table.
	 */
	private const KNOWN = array(
		'WPSEO_VERSION'             => array( 'Yoast SEO', '_yoast_wpseo_metadesc' ),
		'RANK_MATH_VERSION'         => array( 'Rank Math', 'rank_math_description' ),
		'AIOSEO_VERSION'            => array( 'All in One SEO', '' ),
		'SEOPRESS_VERSION'          => array( 'SEOPress', '_seopress_titles_desc' ),
		'THE_SEO_FRAMEWORK_VERSION' => array( 'The SEO Framework', '_genesis_description' ),
	);

	/**
	 * The name of the active SEO plugin, or an empty string.
	 */
	public static function name(): string {
		return self::active()[0];
	}

	/**
	 * The meta key that holds the description of a post, or an empty string.
	 */
	public static function description_key(): string {
		return self::active()[1];
	}

	/**
	 * Whether this plugin prints the title, description and social tags.
	 */
	public static function leaves_tags_to_us(): bool {
		/**
		 * Filters whether BirchSeek prints the SEO title, description and social tags of a post.
		 * Return false when a plugin or theme that BirchSeek does not know prints them.
		 *
		 * @param bool $prints True when no known SEO plugin is active.
		 */
		return (bool) apply_filters( 'birchseek_print_seo_tags', '' === self::name() );
	}

	/**
	 * Name and description key of the active plugin.
	 *
	 * @return array{0: string, 1: string}
	 */
	private static function active(): array {
		foreach ( self::KNOWN as $constant => $plugin ) {
			if ( defined( $constant ) ) {
				return $plugin;
			}
		}
		return array( '', '' );
	}
}
