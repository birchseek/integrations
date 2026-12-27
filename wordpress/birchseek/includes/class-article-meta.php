<?php
/**
 * The post meta that BirchSeek or the editor panel writes.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Registers the fields for REST and reads them.
 */
final class Article_Meta {

	public const TITLE        = '_birchseek_title';
	public const DESCRIPTION  = '_birchseek_description';
	public const KEYWORD      = '_birchseek_focus_keyword';
	public const SOCIAL_IMAGE = '_birchseek_social_image';
	public const SCHEMA       = '_birchseek_schema';

	/**
	 * Late on init, after the plugins and the theme registered their post types.
	 */
	public static function hook(): void {
		add_action( 'init', array( self::class, 'register' ), 99 );
	}

	/**
	 * The fields that this site uses. An SEO plugin has its own title, description, keyword and
	 * image, so only the structured data is left: a field that is open to REST is a field that
	 * is printed, and BirchSeek reads the list from the schema of the post type.
	 *
	 * @return array<string, callable> Meta key to sanitizer.
	 */
	public static function fields(): array {
		$fields = array( self::SCHEMA => array( self::class, 'sanitize_schema' ) );
		if ( Seo_Plugin::leaves_tags_to_us() ) {
			$fields[ self::TITLE ]        = 'sanitize_text_field';
			$fields[ self::DESCRIPTION ]  = 'sanitize_text_field';
			$fields[ self::KEYWORD ]      = 'sanitize_text_field';
			$fields[ self::SOCIAL_IMAGE ] = 'sanitize_url';
		}
		return $fields;
	}

	/**
	 * The post types that can hold an article.
	 *
	 * @return string[]
	 */
	public static function post_types(): array {
		$types = get_post_types(
			array(
				'public'       => true,
				'show_in_rest' => true,
			)
		);
		unset( $types['attachment'] );
		return array_values( $types );
	}

	/**
	 * Registers each field on each post type.
	 */
	public static function register(): void {
		foreach ( self::post_types() as $post_type ) {
			// REST has a meta field only on post types with this feature.
			add_post_type_support( $post_type, 'custom-fields' );
			foreach ( self::fields() as $key => $sanitize ) {
				register_post_meta(
					$post_type,
					$key,
					array(
						'type'              => 'string',
						'single'            => true,
						'default'           => '',
						'sanitize_callback' => $sanitize,
						'auth_callback'     => array( self::class, 'may_edit' ),
						'show_in_rest'      => array(
							// The page shows what it needs. The raw fields are for editors.
							'schema' => array( 'context' => array( 'edit' ) ),
						),
					)
				);
			}
		}
	}

	/**
	 * Whether a user may write a field of a post.
	 *
	 * @param bool   $allowed  Not used: the keys are protected, so core says no.
	 * @param string $meta_key Not used.
	 * @param int    $post_id  Post ID.
	 * @param int    $user_id  User ID.
	 */
	public static function may_edit( $allowed, $meta_key, $post_id, $user_id ): bool {
		return user_can( $user_id, 'edit_post', $post_id );
	}

	/**
	 * One field of a post.
	 *
	 * @param int    $post_id Post ID.
	 * @param string $key     Meta key.
	 */
	public static function get( int $post_id, string $key ): string {
		$value = get_post_meta( $post_id, $key, true );
		return is_string( $value ) ? trim( $value ) : '';
	}

	/**
	 * Keeps a JSON object or list, and nothing else.
	 *
	 * @param mixed $value JSON text.
	 */
	public static function sanitize_schema( $value ): string {
		$data = is_string( $value ) ? json_decode( $value ) : null;
		return is_object( $data ) || is_array( $data ) ? self::encode_schema( $data ) : '';
	}

	/**
	 * JSON that cannot close the script element it is printed in.
	 *
	 * @param object|array $data Decoded JSON. Objects stay objects, so that {} does not become [].
	 */
	private static function encode_schema( $data ): string {
		return (string) wp_json_encode( $data, JSON_HEX_TAG | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
	}
}
