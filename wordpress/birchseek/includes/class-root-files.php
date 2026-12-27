<?php
/**
 * Text files at the root of the site that WordPress answers: the IndexNow key and llms.txt.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * Serves the files, and knows when a real file on the disk is served in their place.
 */
final class Root_Files {

	/**
	 * After init, so that each post type is there for llms.txt.
	 */
	public static function hook(): void {
		add_action( 'wp_loaded', array( self::class, 'serve' ) );
	}

	/**
	 * Answers a request for one of the files and stops.
	 */
	public static function serve(): void {
		$name = self::requested_name();
		if ( '' === $name ) {
			return;
		}
		$key = self::indexnow_key();
		if ( '' !== $key && $key . '.txt' === $name ) {
			$text = $key;
		} elseif ( 'llms.txt' === $name && Llms_Txt::is_enabled() ) {
			$text = Llms_Txt::text();
		} else {
			return;
		}
		status_header( 200 );
		header( 'Content-Type: text/plain; charset=utf-8' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'X-Robots-Tag: noindex' );
		// A plain text file: HTML escaping would change it.
		echo $text; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		exit;
	}

	/**
	 * The saved IndexNow key, or an empty string.
	 */
	public static function indexnow_key(): string {
		return self::sanitize_key( get_option( OPTION_INDEXNOW_KEY, '' ) );
	}

	/**
	 * A key as the IndexNow protocol allows it: 8 to 128 letters, digits and hyphens.
	 *
	 * @param mixed $key What the user typed. A pasted file name is accepted too.
	 */
	public static function sanitize_key( $key ): string {
		$key = is_string( $key ) ? preg_replace( '/\.txt$/i', '', trim( $key ) ) : '';
		return preg_match( '/^[A-Za-z0-9-]{8,128}$/D', $key ) ? $key : '';
	}

	/**
	 * The path of a file on the disk that the web server sends before WordPress runs, or an
	 * empty string. Admin only: get_home_path() is not loaded on the public site.
	 *
	 * @param string $name File name.
	 */
	public static function file_on_disk( string $name ): string {
		if ( is_multisite() && self::home_path() ) {
			// The address of this site is a folder that is not on the disk.
			return '';
		}
		$path = get_home_path() . $name;
		return file_exists( $path ) ? $path : '';
	}

	/**
	 * The folder of the site's address without slashes at its ends, or an empty string.
	 */
	public static function home_path(): string {
		return trim( (string) wp_parse_url( home_url(), PHP_URL_PATH ), '/' );
	}

	/**
	 * The name of the .txt file at the site's root that this request asks for.
	 */
	private static function requested_name(): string {
		if ( ! isset( $_SERVER['REQUEST_URI'] ) ) {
			return '';
		}
		$uri    = esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ) );
		$path   = ltrim( (string) wp_parse_url( $uri, PHP_URL_PATH ), '/' );
		$folder = self::home_path();
		if ( '' !== $folder ) {
			if ( 0 !== strpos( $path, $folder . '/' ) ) {
				return '';
			}
			$path = substr( $path, strlen( $folder ) + 1 );
		}
		return preg_match( '/^[A-Za-z0-9-]+\.txt$/D', $path ) ? $path : '';
	}
}
