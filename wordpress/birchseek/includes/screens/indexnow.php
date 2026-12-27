<?php
/**
 * The IndexNow tab.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The IndexNow tab.
 */
function show_indexnow_tab(): void {
	$key = Root_Files::indexnow_key();
	?>
	<h2><?php esc_html_e( 'IndexNow key', 'birchseek' ); ?></h2>
	<p><?php esc_html_e( 'IndexNow tells Bing, Yandex, Seznam, Naver and Yep that a page is new or changed. They ask for a file with your key, to know that the message came from the owner of the site. This plugin serves the file and sends nothing itself.', 'birchseek' ); ?></p>
	<p><?php esc_html_e( 'In BirchSeek, copy the key from Settings > Project > IndexNow. Save it here, then turn IndexNow on there. A key from another IndexNow tool works too.', 'birchseek' ); ?></p>
	<?php
	if ( '' !== $key ) {
		Settings_Page::file_status( $key . '.txt', $key );
		if ( '' !== Root_Files::home_path() ) {
			Settings_Page::note( 'warn', __( 'This site is in a folder. BirchSeek looks for the key at the root of the domain, so put the file there yourself. The file here is valid only for addresses in this folder.', 'birchseek' ) );
		}
	}
	?>
	<form action="options.php" method="post">
		<?php settings_fields( 'birchseek_indexnow' ); ?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><label for="birchseek-key"><?php esc_html_e( 'Key', 'birchseek' ); ?></label></th>
				<td>
					<input id="birchseek-key" class="regular-text code" type="text" name="<?php echo esc_attr( OPTION_INDEXNOW_KEY ); ?>" value="<?php echo esc_attr( $key ); ?>" autocomplete="off" spellcheck="false">
					<p class="description"><?php esc_html_e( 'The key is not a secret. Empty the field to stop serving the file.', 'birchseek' ); ?></p>
				</td>
			</tr>
		</table>
		<?php submit_button(); ?>
	</form>
	<?php
}
