<?php
/**
 * Settings > BirchSeek.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * One screen with a tab for each part. The Settings API saves the forms.
 */
final class Settings_Page {

	private const SLUG = 'birchseek';

	/**
	 * Adds the hooks.
	 */
	public static function hook(): void {
		add_action( 'admin_init', array( self::class, 'register_settings' ) );
		add_action( 'admin_menu', array( self::class, 'add_page' ) );
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( PLUGIN_FILE ), array( self::class, 'action_links' ) );
	}

	/**
	 * One option group for each form, so that a form saves its own option only.
	 */
	public static function register_settings(): void {
		register_setting(
			'birchseek_llms',
			OPTION_LLMS_TXT,
			array(
				'type'              => 'object',
				'sanitize_callback' => array( Llms_Txt::class, 'sanitize' ),
			)
		);
		register_setting(
			'birchseek_crawlers',
			OPTION_BLOCKED_CRAWLERS,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( Ai_Crawlers::class, 'sanitize' ),
			)
		);
		register_setting(
			'birchseek_indexnow',
			OPTION_INDEXNOW_KEY,
			array(
				'type'              => 'string',
				'sanitize_callback' => array( self::class, 'sanitize_indexnow_key' ),
			)
		);
	}

	/**
	 * Keeps the old key when the new one is not a key.
	 *
	 * @param mixed $input What the user typed.
	 */
	public static function sanitize_indexnow_key( $input ): string {
		$key = Root_Files::sanitize_key( $input );
		if ( '' === $key && is_string( $input ) && '' !== trim( $input ) ) {
			add_settings_error(
				OPTION_INDEXNOW_KEY,
				'birchseek_key',
				__( 'The key was not saved. A key has 8 to 128 letters, digits and hyphens.', 'birchseek' )
			);
			return Root_Files::indexnow_key();
		}
		return $key;
	}

	/**
	 * Adds the screen to the Settings menu.
	 */
	public static function add_page(): void {
		add_options_page( 'BirchSeek', 'BirchSeek', 'manage_options', self::SLUG, array( self::class, 'render' ) );
	}

	/**
	 * Adds a Settings link to the row in the plugin list.
	 *
	 * @param string[] $links Links of the row.
	 * @return string[]
	 */
	public static function action_links( $links ): array {
		$link = sprintf( '<a href="%s">%s</a>', esc_url( self::url() ), esc_html__( 'Settings', 'birchseek' ) );
		return array_merge( array( $link ), $links );
	}

	/**
	 * The script and style of the screen.
	 *
	 * @param string $screen Hook name of the current screen.
	 */
	public static function enqueue( $screen ): void {
		if ( 'settings_page_' . self::SLUG !== $screen ) {
			return;
		}
		wp_enqueue_style( 'birchseek-settings', plugins_url( 'assets/css/settings.css', PLUGIN_FILE ), array(), VERSION );
		wp_enqueue_script( 'birchseek-settings', plugins_url( 'assets/js/settings.js', PLUGIN_FILE ), array( 'wp-api-fetch', 'wp-i18n' ), VERSION, true );
		wp_set_script_translations( 'birchseek-settings', 'birchseek' );
		wp_localize_script( 'birchseek-settings', 'birchseekSettings', array( 'restUrl' => rest_url() ) );
	}

	/**
	 * The screen.
	 */
	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$tabs = array(
			'connection' => __( 'Connection', 'birchseek' ),
			'llms'       => __( 'llms.txt', 'birchseek' ),
			'crawlers'   => __( 'AI crawlers', 'birchseek' ),
			'indexnow'   => __( 'IndexNow', 'birchseek' ),
		);
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- It only selects the tab to show.
		$tab = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : '';
		$tab = isset( $tabs[ $tab ] ) ? $tab : 'connection';
		?>
		<div class="wrap birchseek-settings">
			<h1>BirchSeek</h1>
			<nav class="nav-tab-wrapper" aria-label="<?php esc_attr_e( 'BirchSeek settings', 'birchseek' ); ?>">
				<?php foreach ( $tabs as $slug => $label ) : ?>
					<a
						href="<?php echo esc_url( self::url( $slug ) ); ?>"
						class="nav-tab<?php echo $slug === $tab ? ' nav-tab-active' : ''; ?>"
						<?php echo $slug === $tab ? 'aria-current="page"' : ''; ?>
					><?php echo esc_html( $label ); ?></a>
				<?php endforeach; ?>
			</nav>
			<?php
			require_once __DIR__ . '/screens/' . $tab . '.php';
			call_user_func( __NAMESPACE__ . '\\show_' . $tab . '_tab' );
			?>
		</div>
		<?php
	}

	/**
	 * Says who answers a file at the root of the site. settings.js replaces the text with what
	 * the address really gives.
	 *
	 * @param string $name     File name.
	 * @param string $expected Text that the file must have.
	 */
	public static function file_status( string $name, string $expected ): void {
		$on_disk = Root_Files::file_on_disk( $name );
		if ( '' !== $on_disk ) {
			self::note(
				'bad',
				sprintf(
					/* translators: 1: file name, 2: path on the server */
					__( 'There is a real %1$s file on the server (%2$s). The web server sends that file, and the settings on this page have no effect. Delete or rename it to use them.', 'birchseek' ),
					$name,
					$on_disk
				)
			);
			return;
		}
		printf(
			'<p class="birchseek-file" data-url="%s" data-expected="%s"><a href="%s">%s</a> <span aria-live="polite"></span></p>',
			esc_url( home_url( '/' . $name ) ),
			esc_attr( trim( $expected ) ),
			esc_url( home_url( '/' . $name ) ),
			esc_html( home_url( '/' . $name ) )
		);
	}

	/**
	 * An inline notice in the page.
	 *
	 * @param string $state good, warn, bad or info.
	 * @param string $text  Plain text.
	 */
	public static function note( string $state, string $text ): void {
		$types = array(
			'good' => 'success',
			'warn' => 'warning',
			'bad'  => 'error',
			'info' => 'info',
		);
		printf(
			'<div class="notice inline notice-%s"><p>%s</p></div>',
			esc_attr( $types[ $state ] ),
			esc_html( $text )
		);
	}

	/**
	 * The address of the screen.
	 *
	 * @param string $tab Tab slug.
	 */
	private static function url( string $tab = '' ): string {
		$args = array( 'page' => self::SLUG );
		if ( '' !== $tab ) {
			$args['tab'] = $tab;
		}
		return add_query_arg( $args, admin_url( 'options-general.php' ) );
	}
}
