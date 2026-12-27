<?php
/**
 * Yoast SEO opens its fields to REST for the post type "post" only.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Opens the three fields that BirchSeek writes on the other post types.
 */
final class Yoast_Fields {

	private const KEYS = array( '_yoast_wpseo_title', '_yoast_wpseo_metadesc', '_yoast_wpseo_focuskw' );

	/**
	 * After Article_Meta, which gives each post type a meta field in REST.
	 */
	public static function hook(): void {
		add_action( 'init', array( self::class, 'register' ), 100 );
	}

	/**
	 * Leaves alone each key that Yoast opened itself.
	 */
	public static function register(): void {
		if ( ! defined( 'WPSEO_VERSION' ) ) {
			return;
		}
		foreach ( Article_Meta::post_types() as $post_type ) {
			$registered = get_registered_meta_keys( 'post', $post_type );
			foreach ( self::KEYS as $key ) {
				if ( ! empty( $registered[ $key ]['show_in_rest'] ) ) {
					continue;
				}
				register_post_meta(
					$post_type,
					$key,
					array(
						'type'              => 'string',
						'single'            => true,
						'sanitize_callback' => 'sanitize_text_field',
						'auth_callback'     => array( Article_Meta::class, 'may_edit' ),
						'show_in_rest'      => array(
							'schema' => array( 'context' => array( 'edit' ) ),
						),
					)
				);
			}
		}
	}
}
