<?php
/**
 * What the public page of a post gets in its head.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Prints the title, description, social tags and structured data.
 */
final class Head_Tags {

	/**
	 * Adds the hooks. The SEO plugin is known only after all plugins are loaded.
	 */
	public static function hook(): void {
		add_filter( 'pre_get_document_title', array( self::class, 'title' ), 20 );
		add_action( 'wp_head', array( self::class, 'print_tags' ), 2 );
		add_action( 'wp_head', array( self::class, 'print_schema' ), 20 );
	}

	/**
	 * The SEO title in place of "Post title - Site name".
	 *
	 * @param string $title Title set by another filter, or an empty string.
	 */
	public static function title( $title ) {
		$post_id = self::post_id();
		if ( ! $post_id || ! Seo_Plugin::leaves_tags_to_us() ) {
			return $title;
		}
		$own = Article_Meta::get( $post_id, Article_Meta::TITLE );
		return '' === $own ? $title : esc_html( $own );
	}

	/**
	 * The description and the social tags, on a post that has one of the fields.
	 */
	public static function print_tags(): void {
		$post_id = self::post_id();
		if ( ! $post_id || ! Seo_Plugin::leaves_tags_to_us() ) {
			return;
		}
		$title       = Article_Meta::get( $post_id, Article_Meta::TITLE );
		$description = Article_Meta::get( $post_id, Article_Meta::DESCRIPTION );
		$image       = Article_Meta::get( $post_id, Article_Meta::SOCIAL_IMAGE );
		if ( '' === $title . $description . $image ) {
			return;
		}
		if ( '' === $title ) {
			$title = wp_strip_all_tags( html_entity_decode( get_the_title( $post_id ), ENT_QUOTES, 'UTF-8' ) );
		}
		if ( '' === $image ) {
			$image = (string) get_the_post_thumbnail_url( $post_id, 'full' );
		}

		if ( '' !== $description ) {
			printf( "<meta name=\"description\" content=\"%s\" />\n", esc_attr( $description ) );
		}
		$tags = array(
			'og:type'        => 'post' === get_post_type( $post_id ) ? 'article' : 'website',
			'og:site_name'   => wp_strip_all_tags( html_entity_decode( get_bloginfo( 'name' ), ENT_QUOTES, 'UTF-8' ) ),
			'og:title'       => $title,
			'og:description' => $description,
		);
		foreach ( array_filter( $tags ) as $property => $content ) {
			printf( "<meta property=\"%s\" content=\"%s\" />\n", esc_attr( $property ), esc_attr( $content ) );
		}
		printf( "<meta property=\"og:url\" content=\"%s\" />\n", esc_url( (string) get_permalink( $post_id ) ) );
		if ( '' !== $image ) {
			printf( "<meta property=\"og:image\" content=\"%s\" />\n", esc_url( $image ) );
		}
		// X reads the og: tags for all the rest.
		printf( "<meta name=\"twitter:card\" content=\"%s\" />\n", '' === $image ? 'summary' : 'summary_large_image' );
	}

	/**
	 * The structured data, also next to an SEO plugin: those do not have the article's own.
	 */
	public static function print_schema(): void {
		$post_id = self::post_id();
		// Sanitized again, because a database import does not go through the sanitizer.
		$json = $post_id ? Article_Meta::sanitize_schema( Article_Meta::get( $post_id, Article_Meta::SCHEMA ) ) : '';
		if ( '' !== $json ) {
			wp_print_inline_script_tag( $json, array( 'type' => 'application/ld+json' ) );
		}
	}

	/**
	 * The post this page shows, or 0. A post behind a password gives nothing away.
	 */
	private static function post_id(): int {
		if ( ! is_singular() || post_password_required( get_queried_object_id() ) ) {
			return 0;
		}
		return get_queried_object_id();
	}
}
