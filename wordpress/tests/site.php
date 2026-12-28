<?php
/**
 * Checks of the PHP parts inside a real WordPress: wp eval-file tests/site.php
 * It changes the options of the plugin and puts them back. Use a test site.
 *
 * @package BirchSeek
 */

use BirchSeek\Ai_Crawlers;
use BirchSeek\Article_Meta;
use BirchSeek\Llms_Txt;
use BirchSeek\Opening_Heading;
use BirchSeek\Root_Files;

$is = static function ( $expected, $actual, string $name ): void {
	if ( $expected !== $actual ) {
		WP_CLI::error( $name . "\nexpected: " . var_export( $expected, true ) . "\nactual:   " . var_export( $actual, true ) );
	}
};

// IndexNow key.
$is( 'abcd-1234', Root_Files::sanitize_key( ' abcd-1234.txt ' ), 'a pasted file name is a key' );
foreach ( array( 'short', str_repeat( 'a', 129 ), "abcdefgh\n", 'abcd/../efgh', array(), null ) as $bad ) {
	$is( "abcdefgh\n" === $bad ? 'abcdefgh' : '', Root_Files::sanitize_key( $bad ), 'bad key' );
}

// Structured data.
$is( '{"a":{},"b":[]}', Article_Meta::sanitize_schema( '{"a":{},"b":[]}' ), 'objects stay objects' );
$is( '{"a":"\u003C/script\u003E"}', Article_Meta::sanitize_schema( '{"a":"</script>"}' ), 'no closing tag' );
foreach ( array( '', 'null', '"text"', '12', '{', array( 'a' ) ) as $bad ) {
	$is( '', Article_Meta::sanitize_schema( $bad ), 'not structured data' );
}

// The opening h1.
$is( '<p>x</p>', Opening_Heading::remove( "<h1>Tom &amp; jerry's</h1>\n<p>x</p>", 'Tom &amp; Jerry\'s' ), 'the title goes' );
$is( '<h1>Other</h1><p>x</p>', Opening_Heading::remove( '<h1>Other</h1><p>x</p>', 'Title' ), 'another h1 stays' );
$is( '<p>x</p><h1>Title</h1>', Opening_Heading::remove( '<p>x</p><h1>Title</h1>', 'Title' ), 'a later h1 stays' );

// AI crawlers.
$is( array( 'GPTBot', 'CCBot' ), Ai_Crawlers::sanitize( array( 'CCBot', 'GPTBot', "Evil\nAllow: /", 'GPTBot' ) ), 'known crawlers only' );
$is( "User-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n", Ai_Crawlers::rules( array( 'GPTBot', 'CCBot' ) ), 'one group' );
$is( array(), Ai_Crawlers::sanitize( '' ), 'an empty form' );
$roles = array_unique( array_column( Ai_Crawlers::all(), 'role' ) );
$is( array(), array_diff( $roles, array_keys( Ai_Crawlers::roles() ) ), 'each role has a title' );

$before = get_option( BirchSeek\OPTION_BLOCKED_CRAWLERS );
delete_option( BirchSeek\OPTION_BLOCKED_CRAWLERS );
$is( "User-agent: *\nDisallow: /x/\n", Ai_Crawlers::add_rules( "User-agent: *\nDisallow: /x/\n" ), 'off by default' );
update_option( BirchSeek\OPTION_BLOCKED_CRAWLERS, array( 'GPTBot' ) );
$is( "User-agent: *\nDisallow: /x/\n\nUser-agent: GPTBot\nDisallow: /\n", Ai_Crawlers::add_rules( "User-agent: *\nDisallow: /x/" ), 'a group of its own' );
false === $before ? delete_option( BirchSeek\OPTION_BLOCKED_CRAWLERS ) : update_option( BirchSeek\OPTION_BLOCKED_CRAWLERS, $before );

// The llms.txt file.
$is(
	"# Desks & Co\n\n> Made to order.\n\n## Posts\n\n- [A \[b\]](https://e.com/a_%28b%29): One two\n- [https://e.com/c](https://e.com/c)\n",
	Llms_Txt::render(
		'Desks &amp; Co',
		" Made\nto <b>order</b>. ",
		array(
			'Posts' => array(
				array(
					'name'  => 'A [b]',
					'url'   => 'https://e.com/a_(b)',
					'notes' => "One\n\ntwo",
				),
				array(
					'name'  => '',
					'url'   => 'https://e.com/c',
					'notes' => '',
				),
			),
		)
	),
	'the format of llmstxt.org'
);
$is(
	array(
		'enabled' => false,
		'summary' => 'a b',
		'posts'   => array( 3, 2 ),
	),
	Llms_Txt::sanitize(
		array(
			'summary' => "a\nb",
			'posts'   => array( '3', 'x', '2', '3', 0 ),
			'other'   => 1,
		)
	),
	'known settings only'
);

$before = get_option( BirchSeek\OPTION_LLMS_TXT );
$public = wp_insert_post( array( 'post_title' => 'Public', 'post_status' => 'publish', 'post_excerpt' => 'Seen.' ) );
$draft  = wp_insert_post( array( 'post_title' => 'Draft', 'post_status' => 'draft' ) );
$locked = wp_insert_post( array( 'post_title' => 'Locked', 'post_status' => 'publish', 'post_password' => 'x' ) );
update_option( BirchSeek\OPTION_LLMS_TXT, array( 'enabled' => true, 'summary' => 'S', 'posts' => array( $draft, $public, $locked ) ) );
$text = Llms_Txt::text();
$is( true, false !== strpos( $text, '): Seen.' ), 'a public post is in the file' );
$is( false, strpos( $text, 'Draft' ), 'a draft is not' );
$is( false, strpos( $text, 'Locked' ), 'a locked post is not' );
array_map( static fn( $id ) => wp_delete_post( $id, true ), array( $public, $draft, $locked ) );
false === $before ? delete_option( BirchSeek\OPTION_LLMS_TXT ) : update_option( BirchSeek\OPTION_LLMS_TXT, $before );

WP_CLI::success( 'WordPress ' . get_bloginfo( 'version' ) . ', PHP ' . PHP_VERSION );
