<?php
/**
 * The AI crawlers tab.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The AI crawlers tab.
 */
function show_crawlers_tab(): void {
	$blocked  = Ai_Crawlers::blocked();
	$crawlers = Ai_Crawlers::all();
	$folder   = Root_Files::home_path();
	?>
	<h2><?php esc_html_e( 'AI crawlers', 'birchseek' ); ?></h2>
	<p><?php esc_html_e( 'Choose the crawlers that must stay out. The plugin adds the rule to the robots.txt that WordPress makes. With no choice, it adds nothing.', 'birchseek' ); ?></p>
	<?php
	if ( '' !== $folder ) {
		Settings_Page::note(
			'bad',
			sprintf(
				/* translators: %s: address of the robots.txt at the root of the domain */
				__( 'This site is in a folder. Crawlers read only the robots.txt at the root of the domain (%s), so WordPress cannot give them these rules. Add them to that file.', 'birchseek' ),
				substr( untrailingslashit( home_url() ), 0, -strlen( $folder ) ) . 'robots.txt'
			)
		);
	} elseif ( '' === (string) get_option( 'permalink_structure' ) ) {
		Settings_Page::note( 'bad', __( 'Permalinks are set to Plain, so WordPress does not make a robots.txt. Choose another structure under Settings > Permalinks.', 'birchseek' ) );
	} else {
		Settings_Page::file_status( 'robots.txt', Ai_Crawlers::rules( $blocked ) );
	}
	?>
	<form action="options.php" method="post">
		<?php settings_fields( 'birchseek_crawlers' ); ?>
		<?php foreach ( Ai_Crawlers::roles() as $crawler_role => $about ) : ?>
			<h3><?php echo esc_html( $about['title'] ); ?></h3>
			<p><?php echo esc_html( $about['note'] ); ?></p>
			<table class="widefat striped birchseek-crawlers">
				<thead>
					<tr>
						<th scope="col"><?php esc_html_e( 'Block', 'birchseek' ); ?></th>
						<th scope="col"><?php esc_html_e( 'What a block does', 'birchseek' ); ?></th>
					</tr>
				</thead>
				<tbody>
					<?php foreach ( $crawlers as $token => $crawler ) : ?>
						<?php
						if ( $crawler['role'] !== $crawler_role ) {
							continue;
						}
						?>
						<tr>
							<td>
								<label>
									<input type="checkbox" name="<?php echo esc_attr( OPTION_BLOCKED_CRAWLERS ); ?>[]" value="<?php echo esc_attr( $token ); ?>" <?php checked( in_array( $token, $blocked, true ) ); ?>>
									<strong><?php echo esc_html( $token ); ?></strong>
									<?php echo esc_html( $crawler['vendor'] ); ?>
								</label>
							</td>
							<td>
								<?php echo esc_html( $crawler['cost'] ); ?>
								<?php if ( $crawler['may_ignore'] ) : ?>
									<?php esc_html_e( 'Its maker does not promise that it obeys robots.txt.', 'birchseek' ); ?>
								<?php endif; ?>
								<a href="<?php echo esc_url( $crawler['docs'] ); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Documentation', 'birchseek' ); ?><span class="screen-reader-text"> <?php echo esc_html( $token ); ?></span></a>
							</td>
						</tr>
					<?php endforeach; ?>
				</tbody>
			</table>
		<?php endforeach; ?>
		<p class="description"><?php esc_html_e( 'robots.txt is a request. It does not stop a crawler that ignores it.', 'birchseek' ); ?></p>
		<?php submit_button(); ?>
	</form>
	<?php
}
