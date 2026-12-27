<?php
/**
 * GET /wp-json/birchseek/v1/status
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Tells BirchSeek's connection test that the plugin is here. BirchSeek finds the namespace in
 * the REST index, so it asks only sites that have the plugin.
 */
final class Status_Route {

	/**
	 * Adds the hook.
	 */
	public static function hook(): void {
		add_action( 'rest_api_init', array( self::class, 'register' ) );
	}

	/**
	 * Registers the route.
	 */
	public static function register(): void {
		register_rest_route(
			'birchseek/v1',
			'/status',
			array(
				'methods'             => 'GET',
				'callback'            => array( self::class, 'respond' ),
				'permission_callback' => static function (): bool {
					return current_user_can( 'edit_posts' );
				},
			)
		);
	}

	/**
	 * The version, and the SEO plugin that prints the title and description (null for none).
	 */
	public static function respond(): \WP_REST_Response {
		$seo_plugin = Seo_Plugin::name();
		return new \WP_REST_Response(
			array(
				'version'    => VERSION,
				'seo_plugin' => '' === $seo_plugin ? null : $seo_plugin,
			)
		);
	}
}
