<?php
/**
 * The Connection tab.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The Connection tab: the button and the checks.
 */
function show_connection_tab(): void {
	$connect_url = add_query_arg(
		array(
			'connect' => 'wordpress',
			'site'    => rawurlencode( untrailingslashit( home_url() ) ),
		),
		'https://birchseek.com/app/connectors'
	);
	$state_names = array(
		'good' => __( 'OK', 'birchseek' ),
		'warn' => __( 'Check', 'birchseek' ),
		'bad'  => __( 'Fix', 'birchseek' ),
		'info' => __( 'Info', 'birchseek' ),
		'wait' => __( 'Wait', 'birchseek' ),
	);
	?>
	<h2><?php esc_html_e( 'Connect to BirchSeek', 'birchseek' ); ?></h2>
	<p>
		<?php esc_html_e( 'BirchSeek is a paid service that writes SEO articles and checks each claim against its source. With a paid plan, it delivers articles to this site as drafts.', 'birchseek' ); ?>
		<?php esc_html_e( 'The other tabs and the checks in the editor work without an account.', 'birchseek' ); ?>
	</p>
	<p>
		<a class="button button-primary" href="<?php echo esc_url( $connect_url ); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Connect', 'birchseek' ); ?><span class="screen-reader-text"> <?php esc_html_e( '(opens birchseek.com in a new tab)', 'birchseek' ); ?></span></a>
		<a class="button" href="https://birchseek.com/docs/wordpress/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Setup guide', 'birchseek' ); ?></a>
	</p>
	<p class="description">
		<?php esc_html_e( 'The button opens birchseek.com with the address of this site in the link. Sign in there, then approve the connection in the WordPress window that opens.', 'birchseek' ); ?>
	</p>

	<h2><?php esc_html_e( 'Can the connection work?', 'birchseek' ); ?></h2>
	<table class="widefat striped birchseek-checks">
		<tbody>
			<?php foreach ( Connection_Checks::all() as $check ) : ?>
				<tr
					data-state="<?php echo esc_attr( $check['state'] ); ?>"
					<?php if ( isset( $check['live'] ) ) : ?>
						data-live="<?php echo esc_attr( $check['live'] ); ?>"
					<?php endif; ?>
				>
					<th scope="row"><?php echo esc_html( $check['label'] ); ?></th>
					<td class="birchseek-state"><?php echo esc_html( $state_names[ $check['state'] ] ); ?></td>
					<td class="birchseek-text"><?php echo esc_html( $check['text'] ); ?></td>
				</tr>
			<?php endforeach; ?>
		</tbody>
	</table>
	<noscript><?php Settings_Page::note( 'warn', __( 'Two of the checks need JavaScript.', 'birchseek' ) ); ?></noscript>
	<?php
}
