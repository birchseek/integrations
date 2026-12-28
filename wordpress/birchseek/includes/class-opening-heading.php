<?php
/**
 * The h1 at the start of a delivered article.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The body of an article starts with its title as an h1. The theme prints the title itself.
 */
final class Opening_Heading {

	/**
	 * Late on init, after the plugins and the theme registered their post types.
	 */
	public static function hook(): void {
		add_action(
			'init',
			static function (): void {
				foreach ( Article_Meta::post_types() as $post_type ) {
					add_filter( "rest_pre_insert_$post_type", array( self::class, 'clean' ), 10, 2 );
				}
			},
			99
		);
	}

	/**
	 * Cleans a post that a request writes together with a BirchSeek field.
	 *
	 * @param \stdClass        $post    The post for the database.
	 * @param \WP_REST_Request $request The request.
	 */
	public static function clean( $post, $request ) {
		$ours = array_filter(
			array_keys( (array) $request['meta'] ),
			static function ( $key ): bool {
				return 0 === strpos( (string) $key, '_birchseek_' );
			}
		);
		if ( $ours && isset( $post->post_content ) ) {
			$title              = $post->post_title ?? get_post_field( 'post_title', $post->ID ?? 0, 'raw' );
			$post->post_content = self::remove( $post->post_content, $title );
		}
		return $post;
	}

	/**
	 * The text without an opening h1 that repeats the title.
	 *
	 * @param string $html  Post content.
	 * @param string $title Post title.
	 */
	public static function remove( string $html, string $title ): string {
		$found = preg_match( '~^\s*<h1\b[^>]*>(.*?)</h1>\s*~is', $html, $match );
		$same  = $found && self::normalize( wp_strip_all_tags( $match[1] ) ) === self::normalize( $title );
		return $same ? substr( $html, strlen( $match[0] ) ) : $html;
	}

	/**
	 * Plain text in lower case.
	 *
	 * @param string $text Text with entities.
	 */
	private static function normalize( string $text ): string {
		return mb_strtolower( trim( html_entity_decode( $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) );
	}
}
