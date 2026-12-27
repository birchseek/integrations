<?php
/**
 * The panel next to the post: its scripts, and the box of the classic editor.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Loads the panel in both editors and saves the fields of the classic one.
 */
final class Editor_Panel {

	private const NONCE = 'birchseek_meta_nonce';

	/**
	 * Adds the hooks.
	 */
	public static function hook(): void {
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue' ) );
		add_action( 'add_meta_boxes', array( self::class, 'add_box' ) );
		add_action( 'save_post', array( self::class, 'save' ) );
	}

	/**
	 * Scripts for the editor that this post opens in.
	 */
	public static function enqueue(): void {
		$screen = get_current_screen();
		if ( ! $screen || 'post' !== $screen->base || ! in_array( $screen->post_type, Article_Meta::post_types(), true ) ) {
			return;
		}
		self::script( 'birchseek-checks', 'checks.js', array() );
		self::script( 'birchseek-panel', 'panel.js', array( 'birchseek-checks', 'wp-components', 'wp-element', 'wp-i18n', 'wp-wordcount' ) );
		wp_set_script_translations( 'birchseek-panel', 'birchseek' );
		wp_localize_script( 'birchseek-panel', 'birchseekEditor', self::config() );
		wp_enqueue_style( 'birchseek-panel', plugins_url( 'assets/css/panel.css', PLUGIN_FILE ), array( 'wp-components' ), VERSION );

		if ( $screen->is_block_editor() ) {
			self::script( 'birchseek-editor-block', 'editor-block.js', array( 'birchseek-panel', 'wp-data', 'wp-edit-post', 'wp-editor', 'wp-plugins', 'wp-url' ) );
			wp_set_script_translations( 'birchseek-editor-block', 'birchseek' );
			return;
		}
		$post = get_post();
		if ( $post ) {
			self::script( 'birchseek-editor-classic', 'editor-classic.js', array( 'birchseek-panel', 'editor' ) );
			wp_localize_script( 'birchseek-editor-classic', 'birchseekClassicPost', self::classic_post( $post ) );
		}
	}

	/**
	 * Adds the box. The block editor has the sidebar.
	 *
	 * @param string $post_type Post type of the screen.
	 */
	public static function add_box( $post_type ): void {
		if ( ! in_array( $post_type, Article_Meta::post_types(), true ) ) {
			return;
		}
		add_meta_box(
			'birchseek',
			__( 'BirchSeek checks', 'birchseek' ),
			array( self::class, 'render_box' ),
			$post_type,
			'normal',
			'default',
			array( '__back_compat_meta_box' => true )
		);
	}

	/**
	 * The place where editor-classic.js puts the panel.
	 */
	public static function render_box(): void {
		wp_nonce_field( 'birchseek_meta', self::NONCE );
		echo '<div id="birchseek-classic"></div>';
	}

	/**
	 * Saves the fields that changed in the classic editor.
	 *
	 * @param int $post_id Post ID.
	 */
	public static function save( $post_id ): void {
		if (
			! isset( $_POST[ self::NONCE ], $_POST['post_ID'], $_POST['birchseek_meta'] )
			|| ! wp_verify_nonce( sanitize_key( wp_unslash( $_POST[ self::NONCE ] ) ), 'birchseek_meta' )
			|| (int) $_POST['post_ID'] !== (int) $post_id
			|| ! current_user_can( 'edit_post', $post_id )
		) {
			return;
		}
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Each field has its own sanitizer, used below.
		$input = (array) wp_unslash( $_POST['birchseek_meta'] );
		foreach ( Article_Meta::fields() as $key => $sanitize ) {
			if ( isset( $input[ $key ] ) && is_string( $input[ $key ] ) ) {
				update_post_meta( $post_id, $key, wp_slash( call_user_func( $sanitize, $input[ $key ] ) ) );
			}
		}
	}

	/**
	 * What the panel needs to know about the site.
	 */
	private static function config(): array {
		return array(
			'siteUrl'    => home_url( '/' ),
			'siteName'   => wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
			// The mark between title and site name, as the theme and core write it.
			'separator'  => html_entity_decode(
				trim( wptexturize( ' ' . apply_filters( 'document_title_separator', '-' ) . ' ' ) ), // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- A core filter.
				ENT_QUOTES,
				'UTF-8'
			),
			'locale'     => get_bloginfo( 'language' ),
			'printsTags' => Seo_Plugin::leaves_tags_to_us(),
			'seoPlugin'  => Seo_Plugin::name(),
			'keys'       => array(
				'title'       => Article_Meta::TITLE,
				'description' => Article_Meta::DESCRIPTION,
				'keyword'     => Article_Meta::KEYWORD,
				'socialImage' => Article_Meta::SOCIAL_IMAGE,
				'schema'      => Article_Meta::SCHEMA,
			),
		);
	}

	/**
	 * The saved post, for the classic editor.
	 *
	 * @param \WP_Post $post Post.
	 */
	private static function classic_post( \WP_Post $post ): array {
		$meta = array();
		foreach ( array_keys( Article_Meta::fields() ) as $key ) {
			$meta[ $key ] = Article_Meta::get( $post->ID, $key );
		}
		$url = '';
		if ( 'auto-draft' !== $post->post_status ) {
			$url = 'publish' === $post->post_status ? get_permalink( $post ) : get_preview_post_link( $post );
		}
		return array(
			'meta'     => $meta,
			'savedUrl' => (string) $url,
			'savedAt'  => $post->post_modified,
		);
	}

	/**
	 * Adds one of the plugin's scripts to the page.
	 *
	 * @param string   $handle       Handle.
	 * @param string   $file         File in assets/js.
	 * @param string[] $dependencies Handles.
	 */
	private static function script( string $handle, string $file, array $dependencies ): void {
		wp_enqueue_script( $handle, plugins_url( 'assets/js/' . $file, PLUGIN_FILE ), $dependencies, VERSION, true );
	}
}
