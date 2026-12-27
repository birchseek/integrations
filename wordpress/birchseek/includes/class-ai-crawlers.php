<?php
/**
 * Rules for AI crawlers in the robots.txt that WordPress makes.
 *
 * @package BirchSeek
 */

namespace BirchSeek;

defined( 'ABSPATH' ) || exit;

/**
 * The crawlers, and the group that blocks the chosen ones.
 */
final class Ai_Crawlers {

	/**
	 * Before the SEO plugins, which add their own part at the end of the file.
	 */
	public static function hook(): void {
		add_filter( 'robots_txt', array( self::class, 'add_rules' ), 20 );
	}

	/**
	 * Adds the group to robots.txt.
	 *
	 * @param string $robots The file so far.
	 */
	public static function add_rules( $robots ): string {
		$rules = self::rules( self::blocked() );
		return '' === $rules ? (string) $robots : ltrim( rtrim( (string) $robots ) . "\n\n" . $rules );
	}

	/**
	 * One group that keeps the given crawlers out, or an empty string.
	 *
	 * @param string[] $tokens Crawler names.
	 */
	public static function rules( array $tokens ): string {
		if ( ! $tokens ) {
			return '';
		}
		$lines = array();
		foreach ( $tokens as $token ) {
			$lines[] = 'User-agent: ' . $token;
		}
		$lines[] = 'Disallow: /';
		return implode( "\n", $lines ) . "\n";
	}

	/**
	 * The crawlers that the owner blocked.
	 *
	 * @return string[]
	 */
	public static function blocked(): array {
		return self::sanitize( get_option( OPTION_BLOCKED_CRAWLERS, array() ) );
	}

	/**
	 * Known crawler names only, in the order of the list.
	 *
	 * @param mixed $input Form input or the stored option.
	 * @return string[]
	 */
	public static function sanitize( $input ): array {
		return array_values( array_intersect( array_keys( self::all() ), is_array( $input ) ? $input : array() ) );
	}

	/**
	 * What the three groups of crawlers do.
	 *
	 * @return array<string, array{title: string, note: string}>
	 */
	public static function roles(): array {
		return array(
			'search'   => array(
				'title' => __( 'Answers', 'birchseek' ),
				'note'  => __( 'These build the index that AI answers cite. A block takes the site out of those answers.', 'birchseek' ),
			),
			'user'     => array(
				'title' => __( 'On request', 'birchseek' ),
				'note'  => __( 'These read a page because a person asked an assistant about it.', 'birchseek' ),
			),
			'training' => array(
				'title' => __( 'Training', 'birchseek' ),
				'note'  => __( 'These collect text to train models. A block does not remove the site from answers, except for Gemini.', 'birchseek' ),
			),
		);
	}

	/**
	 * The crawlers by name, as their makers documented them on 2026-12-27.
	 *
	 * "may_ignore" is true when the maker says that the crawler can ignore robots.txt, or makes
	 * no promise. "cost" is what the site loses with a block.
	 *
	 * @return array<string, array{vendor: string, role: string, may_ignore: bool, cost: string, docs: string}>
	 */
	public static function all(): array {
		return array(
			'OAI-SearchBot'        => array(
				'vendor'     => 'OpenAI',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'ChatGPT search cannot cite you.', 'birchseek' ),
				'docs'       => 'https://developers.openai.com/api/docs/bots',
			),
			'Googlebot'            => array(
				'vendor'     => 'Google',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Google Search, AI Overviews and AI Mode cannot read you.', 'birchseek' ),
				'docs'       => 'https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers',
			),
			'Bingbot'              => array(
				'vendor'     => 'Microsoft',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Bing and Copilot cannot read you.', 'birchseek' ),
				'docs'       => 'https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0',
			),
			'PerplexityBot'        => array(
				'vendor'     => 'Perplexity',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Perplexity search cannot list or cite you.', 'birchseek' ),
				'docs'       => 'https://docs.perplexity.ai/docs/resources/perplexity-crawlers',
			),
			'Claude-SearchBot'     => array(
				'vendor'     => 'Anthropic',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Claude finds you less often when it searches.', 'birchseek' ),
				'docs'       => 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler',
			),
			'Applebot'             => array(
				'vendor'     => 'Apple',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Siri, Spotlight and Safari cannot show you. Applebot also obeys a block of Googlebot.', 'birchseek' ),
				'docs'       => 'https://support.apple.com/en-us/119829',
			),
			'Meta-WebIndexer'      => array(
				'vendor'     => 'Meta',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Meta AI cannot cite or link to you.', 'birchseek' ),
				'docs'       => 'https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers',
			),
			'Amzn-SearchBot'       => array(
				'vendor'     => 'Amazon',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Alexa and Amazon search cannot use you.', 'birchseek' ),
				'docs'       => 'https://developer.amazon.com/docs/amazonbot/amazonbot',
			),
			'DuckAssistBot'        => array(
				'vendor'     => 'DuckDuckGo',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'DuckDuckGo leaves you out of its AI answers. Its search results stay the same.', 'birchseek' ),
				'docs'       => 'https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot',
			),
			'MistralAI-Index'      => array(
				'vendor'     => 'Mistral',
				'role'       => 'search',
				'may_ignore' => false,
				'cost'       => __( 'Mistral search cannot use you in answers.', 'birchseek' ),
				'docs'       => 'https://docs.mistral.ai/robots',
			),
			'ChatGPT-User'         => array(
				'vendor'     => 'OpenAI',
				'role'       => 'user',
				'may_ignore' => true,
				'cost'       => __( 'ChatGPT cannot open your page when a person asks about it.', 'birchseek' ),
				'docs'       => 'https://developers.openai.com/api/docs/bots',
			),
			'Perplexity-User'      => array(
				'vendor'     => 'Perplexity',
				'role'       => 'user',
				'may_ignore' => true,
				'cost'       => __( 'Perplexity cannot open your page when a person asks about it.', 'birchseek' ),
				'docs'       => 'https://docs.perplexity.ai/docs/resources/perplexity-crawlers',
			),
			'Claude-User'          => array(
				'vendor'     => 'Anthropic',
				'role'       => 'user',
				'may_ignore' => false,
				'cost'       => __( 'Claude cannot open your page when a person asks about it.', 'birchseek' ),
				'docs'       => 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler',
			),
			'Meta-ExternalFetcher' => array(
				'vendor'     => 'Meta',
				'role'       => 'user',
				'may_ignore' => true,
				'cost'       => __( 'Meta AI cannot open your page when a person asks about it.', 'birchseek' ),
				'docs'       => 'https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers',
			),
			'Amzn-User'            => array(
				'vendor'     => 'Amazon',
				'role'       => 'user',
				'may_ignore' => true,
				'cost'       => __( 'Alexa cannot open your page when a person asks about it.', 'birchseek' ),
				'docs'       => 'https://developer.amazon.com/docs/amazonbot/amazonbot',
			),
			'MistralAI-User'       => array(
				'vendor'     => 'Mistral',
				'role'       => 'user',
				'may_ignore' => false,
				'cost'       => __( 'Mistral Vibe cannot open your page when a person asks about it.', 'birchseek' ),
				'docs'       => 'https://docs.mistral.ai/robots',
			),
			'GPTBot'               => array(
				'vendor'     => 'OpenAI',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'New OpenAI models do not learn from your pages. ChatGPT search is separate.', 'birchseek' ),
				'docs'       => 'https://developers.openai.com/api/docs/bots',
			),
			'Google-Extended'      => array(
				'vendor'     => 'Google',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'New Gemini models do not learn from your pages, and Gemini does not ground its answers in them. Google Search is separate.', 'birchseek' ),
				'docs'       => 'https://developers.google.com/crawling/docs/google-extended',
			),
			'ClaudeBot'            => array(
				'vendor'     => 'Anthropic',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'New Claude models do not learn from your pages. Claude search is separate.', 'birchseek' ),
				'docs'       => 'https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler',
			),
			'Applebot-Extended'    => array(
				'vendor'     => 'Apple',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'Apple does not train its models on your pages. Siri and Spotlight stay.', 'birchseek' ),
				'docs'       => 'https://support.apple.com/en-us/119829',
			),
			'Meta-ExternalAgent'   => array(
				'vendor'     => 'Meta',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'Meta does not train its models on your pages.', 'birchseek' ),
				'docs'       => 'https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers',
			),
			'Amazonbot'            => array(
				'vendor'     => 'Amazon',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'Amazon does not use your pages for its products or to train its models.', 'birchseek' ),
				'docs'       => 'https://developer.amazon.com/docs/amazonbot/amazonbot',
			),
			'MistralAI-Training'   => array(
				'vendor'     => 'Mistral',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'Mistral does not train its models on your pages.', 'birchseek' ),
				'docs'       => 'https://docs.mistral.ai/robots',
			),
			'CCBot'                => array(
				'vendor'     => 'Common Crawl',
				'role'       => 'training',
				'may_ignore' => false,
				'cost'       => __( 'You leave future Common Crawl datasets, which many model makers use.', 'birchseek' ),
				'docs'       => 'https://commoncrawl.org/ccbot',
			),
			'Bytespider'           => array(
				'vendor'     => 'ByteDance',
				'role'       => 'training',
				'may_ignore' => true,
				'cost'       => __( 'ByteDance does not say what it uses your pages for.', 'birchseek' ),
				'docs'       => 'https://zhanzhang.toutiao.com/',
			),
		);
	}
}
