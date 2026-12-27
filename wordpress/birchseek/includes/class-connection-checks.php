<?php
/**
 * What BirchSeek needs to publish to this site.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The checks that PHP can answer. The browser does the two that need a request to the site.
 */
final class Connection_Checks {

	/**
	 * The app_id that BirchSeek sends to the "Authorize Application" screen.
	 */
	private const APP_ID = '6f5b2c1e-8a47-4d1b-9c3e-2b7a5d0e4f19';

	/**
	 * All checks. "live" names a check that settings.js fills in.
	 *
	 * @return array<array{label: string, state: string, text: string, live?: string}>
	 */
	public static function all(): array {
		$checks = array(
			self::https(),
			self::permalinks(),
			array(
				'label' => __( 'REST API', 'birchseek' ),
				'state' => 'wait',
				'text'  => __( 'Checking...', 'birchseek' ),
				'live'  => 'rest',
			),
			self::application_passwords(),
			array(
				'label' => __( 'Sign-in header', 'birchseek' ),
				'state' => 'wait',
				'text'  => __( 'Checking...', 'birchseek' ),
				'live'  => 'authorization',
			),
			self::role(),
			self::seo_plugin(),
		);
		if ( untrailingslashit( home_url() ) !== untrailingslashit( site_url() ) ) {
			$checks[] = array(
				'label' => __( 'Addresses', 'birchseek' ),
				'state' => 'warn',
				'text'  => sprintf(
					/* translators: 1: site address, 2: path of the profile screen */
					__( 'WordPress is in another folder than the site, so the connect window of BirchSeek does not open. In BirchSeek, enter %1$s as the site URL and an application password that you make under %2$s.', 'birchseek' ),
					home_url(),
					__( 'Users > Profile', 'birchseek' )
				),
			);
		}
		$password = self::application_password();
		if ( $password ) {
			$checks[] = $password;
		}
		return $checks;
	}

	/**
	 * BirchSeek takes https:// addresses only.
	 */
	private static function https(): array {
		$ok = wp_is_using_https();
		return array(
			'label' => __( 'HTTPS', 'birchseek' ),
			'state' => $ok ? 'good' : 'bad',
			'text'  => $ok
				? __( 'The site uses HTTPS.', 'birchseek' )
				: __( 'The site address does not start with https://. BirchSeek does not send a password over HTTP. Install a certificate, then change both addresses under Settings > General.', 'birchseek' ),
		);
	}

	/**
	 * Without pretty permalinks, /wp-json/ and the virtual robots.txt do not exist.
	 */
	private static function permalinks(): array {
		$ok = '' !== (string) get_option( 'permalink_structure' );
		return array(
			'label' => __( 'Permalinks', 'birchseek' ),
			'state' => $ok ? 'good' : 'bad',
			'text'  => $ok
				? __( 'Pretty permalinks are on.', 'birchseek' )
				: __( 'Permalinks are set to Plain, so /wp-json/ does not open. Choose another structure under Settings > Permalinks.', 'birchseek' ),
		);
	}

	/**
	 * Application passwords, for the site and for this user.
	 */
	private static function application_passwords(): array {
		$state = 'bad';
		if ( ! wp_is_application_passwords_supported() ) {
			$text = __( 'WordPress offers application passwords only on HTTPS.', 'birchseek' );
		} elseif ( ! wp_is_application_passwords_available() ) {
			$text = __( 'A plugin or the theme turned application passwords off. Look in the settings of your security plugin.', 'birchseek' );
		} elseif ( ! wp_is_application_passwords_available_for_user( get_current_user_id() ) ) {
			$text = __( 'Application passwords are off for your user. Look in the settings of your security plugin, or connect as another user.', 'birchseek' );
		} else {
			$state = 'good';
			$text  = __( 'Application passwords are on.', 'birchseek' );
		}
		return array(
			'label' => __( 'Application passwords', 'birchseek' ),
			'state' => $state,
			'text'  => $text,
		);
	}

	/**
	 * BirchSeek writes as the user who approves the connection.
	 */
	private static function role(): array {
		$user  = wp_get_current_user();
		$names = array();
		foreach ( $user->roles as $role ) {
			$names[] = translate_user_role( wp_roles()->get_names()[ $role ] ?? $role );
		}
		$who = $names ? $user->user_login . ' (' . implode( ', ', $names ) . ')' : $user->user_login;
		if ( ! current_user_can( 'edit_posts' ) ) {
			$state = 'bad';
			/* translators: %s: user name and role */
			$text = __( 'You are signed in as %s, who cannot write posts. Connect as an Author, an Editor or an Administrator.', 'birchseek' );
		} elseif ( ! current_user_can( 'publish_posts' ) ) {
			$state = 'warn';
			/* translators: %s: user name and role */
			$text = __( 'You are signed in as %s, who can write drafts and cannot publish.', 'birchseek' );
		} else {
			$state = 'good';
			/* translators: %s: user name and role */
			$text = __( 'You are signed in as %s, who can write and publish posts. BirchSeek writes as the user who approves the connection.', 'birchseek' );
		}
		return array(
			'label' => __( 'User', 'birchseek' ),
			'state' => $state,
			'text'  => sprintf( $text, $who ),
		);
	}

	/**
	 * Who prints the title and description of an article.
	 */
	private static function seo_plugin(): array {
		$name = Seo_Plugin::name();
		if ( 'The SEO Framework' === $name ) {
			$text = __( 'The SEO Framework prints the title and description. BirchSeek does not write its fields. The meta description of an article goes in the excerpt.', 'birchseek' );
		} elseif ( '' !== $name ) {
			/* translators: %s: name of an SEO plugin */
			$text = sprintf( __( '%s prints the title, description and social tags. BirchSeek writes its fields. This plugin adds the structured data of the article.', 'birchseek' ), $name );
		} else {
			$text = __( 'No SEO plugin found. This plugin prints the title, description, social tags and structured data of an article.', 'birchseek' );
		}
		return array(
			'label' => __( 'SEO plugin', 'birchseek' ),
			'state' => 'info',
			'text'  => $text,
		);
	}

	/**
	 * The application password that BirchSeek got from this user, if there is one.
	 */
	private static function application_password(): ?array {
		foreach ( \WP_Application_Passwords::get_user_application_passwords( get_current_user_id() ) as $item ) {
			if ( self::APP_ID !== ( $item['app_id'] ?? '' ) ) {
				continue;
			}
			$text = __( 'You made an application password for BirchSeek. It was not used yet.', 'birchseek' );
			if ( ! empty( $item['last_used'] ) ) {
				/* translators: %s: date */
				$text = sprintf( __( 'You made an application password for BirchSeek. Last used: %s.', 'birchseek' ), wp_date( get_option( 'date_format' ), $item['last_used'] ) );
			}
			return array(
				'label' => __( 'Connection', 'birchseek' ),
				'state' => 'info',
				'text'  => $text,
			);
		}
		return null;
	}
}
