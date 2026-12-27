<?php
/**
 * The llms.txt of the site, in the format of llmstxt.org.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Makes the file from the posts that the owner selected.
 */
final class Llms_Txt {

	/**
	 * The saved settings.
	 *
	 * @return array{enabled: bool, summary: string, posts: int[]}
	 */
	public static function settings(): array {
		return self::sanitize( get_option( OPTION_LLMS_TXT, array() ) );
	}

	/**
	 * Whether the owner turned the file on.
	 */
	public static function is_enabled(): bool {
		return self::settings()['enabled'];
	}

	/**
	 * Settings with known keys and types only.
	 *
	 * @param mixed $input Form input or the stored option.
	 * @return array{enabled: bool, summary: string, posts: int[]}
	 */
	public static function sanitize( $input ): array {
		$input   = is_array( $input ) ? $input : array();
		$summary = isset( $input['summary'] ) && is_string( $input['summary'] ) ? $input['summary'] : '';
		$posts   = isset( $input['posts'] ) && is_array( $input['posts'] ) ? $input['posts'] : array();
		return array(
			'enabled' => ! empty( $input['enabled'] ),
			'summary' => sanitize_text_field( $summary ),
			'posts'   => array_values( array_unique( array_filter( array_map( 'absint', $posts ) ) ) ),
		);
	}

	/**
	 * The selected posts that a visitor can read, in the order of the selection.
	 *
	 * @return \WP_Post[]
	 */
	public static function posts(): array {
		$ids = self::settings()['posts'];
		if ( ! $ids ) {
			return array();
		}
		return get_posts(
			array(
				'post__in'     => $ids,
				'orderby'      => 'post__in',
				'numberposts'  => count( $ids ),
				'post_type'    => Article_Meta::post_types(),
				'post_status'  => 'publish',
				'has_password' => false,
			)
		);
	}

	/**
	 * The file.
	 */
	public static function text(): string {
		$sections = array();
		foreach ( self::posts() as $post ) {
			$type                       = get_post_type_object( $post->post_type );
			$sections[ $type->label ][] = array(
				'name'  => get_the_title( $post ),
				'url'   => (string) get_permalink( $post ),
				'notes' => self::description( $post ),
			);
		}
		$summary = self::settings()['summary'];
		return self::render(
			get_bloginfo( 'name' ),
			'' === $summary ? get_bloginfo( 'description' ) : $summary,
			$sections
		);
	}

	/**
	 * The Markdown of a file.
	 *
	 * @param string                                                                $name     Name of the site.
	 * @param string                                                                $summary  What the site is.
	 * @param array<string, array<array{name: string, url: string, notes: string}>> $sections Links by heading.
	 */
	public static function render( string $name, string $summary, array $sections ): string {
		$blocks  = array( '# ' . self::line( $name ) );
		$summary = self::line( $summary );
		if ( '' !== $summary ) {
			$blocks[] = '> ' . $summary;
		}
		foreach ( $sections as $heading => $links ) {
			$blocks[] = '## ' . self::line( (string) $heading );
			$items    = array();
			foreach ( $links as $link ) {
				$notes   = self::line( $link['notes'] );
				$title   = str_replace( array( '[', ']' ), array( '\[', '\]' ), self::line( $link['name'] ) );
				$items[] = sprintf(
					'- [%s](%s)%s',
					'' === $title ? $link['url'] : $title,
					str_replace( array( '(', ')', ' ' ), array( '%28', '%29', '%20' ), $link['url'] ),
					'' === $notes ? '' : ': ' . $notes
				);
			}
			$blocks[] = implode( "\n", $items );
		}
		return implode( "\n\n", $blocks ) . "\n";
	}

	/**
	 * Text from WordPress as one line of plain text.
	 *
	 * @param string $text May have entities, tags and line breaks.
	 */
	private static function line( string $text ): string {
		$text = wp_strip_all_tags( html_entity_decode( $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) );
		return trim( (string) preg_replace( '/\s+/u', ' ', $text ) );
	}

	/**
	 * The meta description of a post, else the excerpt that its author wrote.
	 *
	 * @param \WP_Post $post Post.
	 */
	private static function description( \WP_Post $post ): string {
		$key = Seo_Plugin::leaves_tags_to_us() ? Article_Meta::DESCRIPTION : Seo_Plugin::description_key();
		if ( '' !== $key ) {
			$text = Article_Meta::get( $post->ID, $key );
			// SEO plugins keep templates such as %%sitename%% or %title% in the same field.
			if ( '' !== $text && ! preg_match( '/%[a-z_]+%/i', $text ) ) {
				return $text;
			}
		}
		return $post->post_excerpt;
	}
}
