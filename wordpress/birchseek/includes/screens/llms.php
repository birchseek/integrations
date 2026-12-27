<?php
/**
 * The llms.txt tab.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The llms.txt tab.
 */
function show_llms_tab(): void {
	$settings = Llms_Txt::settings();
	$selected = Llms_Txt::posts();
	$name     = OPTION_LLMS_TXT;
	?>
	<h2><?php esc_html_e( 'llms.txt', 'birchseek' ); ?></h2>
	<p><?php esc_html_e( 'A short text file that tells AI tools what the site is and where its main pages are. No AI company promises to read it.', 'birchseek' ); ?></p>
	<?php
	if ( $settings['enabled'] ) {
		Settings_Page::file_status( 'llms.txt', Llms_Txt::text() );
	} elseif ( Root_Files::file_on_disk( 'llms.txt' ) ) {
		Settings_Page::file_status( 'llms.txt', '' );
	}
	?>
	<form action="options.php" method="post">
		<?php settings_fields( 'birchseek_llms' ); ?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><?php esc_html_e( 'File', 'birchseek' ); ?></th>
				<td>
					<label>
						<input type="checkbox" name="<?php echo esc_attr( $name ); ?>[enabled]" value="1" <?php checked( $settings['enabled'] ); ?>>
						<?php esc_html_e( 'Serve llms.txt', 'birchseek' ); ?>
					</label>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="birchseek-summary"><?php esc_html_e( 'Summary', 'birchseek' ); ?></label></th>
				<td>
					<input id="birchseek-summary" class="large-text" type="text" name="<?php echo esc_attr( $name ); ?>[summary]" value="<?php echo esc_attr( $settings['summary'] ); ?>" placeholder="<?php echo esc_attr( wp_specialchars_decode( get_bloginfo( 'description' ), ENT_QUOTES ) ); ?>">
					<p class="description"><?php esc_html_e( 'One sentence that says what the site is. When it is empty, the file has the tagline of the site.', 'birchseek' ); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><?php esc_html_e( 'Pages and posts', 'birchseek' ); ?></th>
				<td id="birchseek-picker" data-field="<?php echo esc_attr( $name ); ?>[posts][]">
					<ul class="birchseek-selected">
						<?php foreach ( $selected as $item ) : ?>
							<li>
								<input type="hidden" name="<?php echo esc_attr( $name ); ?>[posts][]" value="<?php echo esc_attr( (string) $item->ID ); ?>">
								<span><?php echo esc_html( wp_specialchars_decode( wp_strip_all_tags( get_the_title( $item ) ), ENT_QUOTES ) ); ?></span>
								<button type="button" class="button-link button-link-delete"><?php esc_html_e( 'Remove', 'birchseek' ); ?></button>
							</li>
						<?php endforeach; ?>
					</ul>
					<p class="birchseek-empty"<?php echo $selected ? ' hidden' : ''; ?>><?php esc_html_e( 'Nothing selected.', 'birchseek' ); ?></p>
					<p>
						<label for="birchseek-search"><?php esc_html_e( 'Find a page or post', 'birchseek' ); ?></label><br>
						<input id="birchseek-search" type="search" class="regular-text" autocomplete="off">
					</p>
					<ul class="birchseek-results" aria-live="polite"></ul>
					<p class="description"><?php esc_html_e( 'Published items only. The note next to a link is its meta description, or its excerpt.', 'birchseek' ); ?></p>
				</td>
			</tr>
		</table>
		<?php submit_button(); ?>
	</form>
	<?php
}
