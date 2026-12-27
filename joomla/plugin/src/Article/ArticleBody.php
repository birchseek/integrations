<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

use BirchSeek\Plugin\System\Birchseek\Media\Image;
use Joomla\Filter\InputFilter;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * Makes the body safe and ready for the introtext and fulltext columns.
 */
final class ArticleBody
{
    private const VIDEO = '~<iframe\b[^>]*\bsrc="(https://www\.youtube-nocookie\.com/embed/[\w-]+)"[^>]*>\s*</iframe>~i';

    /**
     * @param   callable(string): ?Image  $copyImage  Gives the copy of an image URL, or null to keep the URL
     */
    public static function prepare(string $html, callable $copyImage): string
    {
        $videos = [];
        $html   = preg_replace_callback(self::VIDEO, static function (array $match) use (&$videos) {
            $videos[] = self::video($match[1], self::attribute($match[0], 'title'));

            return '[birchseek-video-' . (\count($videos) - 1) . ']';
        }, $html);

        $html = self::filter($html);
        $html = preg_replace_callback(
            '~<img\b[^>]*>~i',
            static fn (array $match) => self::image($match[0], $copyImage),
            $html
        );

        foreach ($videos as $index => $video) {
            $html = str_replace("[birchseek-video-$index]", $video, $html);
        }

        return trim($html);
    }

    /**
     * Splits after the first paragraph, where Joomla puts "Read more" on list pages.
     *
     * @return  array{string, string}
     */
    public static function split(string $html): array
    {
        $end = str_starts_with($html, '<p>') ? strpos($html, '</p>') : false;

        if ($end === false) {
            return [$html, ''];
        }

        return [substr($html, 0, $end + 4), trim(substr($html, $end + 4))];
    }

    /**
     * Joomla's filter in the mode that it uses for a trusted group: it takes out scripts, frames and
     * event attributes. It does not use the text filters of a user group, because the default one for some
     * groups takes out all HTML.
     */
    private static function filter(string $html): string
    {
        $filter = new InputFilter(
            [],
            [],
            InputFilter::ONLY_BLOCK_DEFINED_TAGS,
            InputFilter::ONLY_BLOCK_DEFINED_ATTRIBUTES
        );

        return $filter->clean($html, 'html');
    }

    private static function video(string $url, string $title): string
    {
        return '<iframe src="' . $url . '" title="' . self::escape($title) . '" width="560" height="315"'
            . ' style="width:100%;height:auto;aspect-ratio:16/9;border:0" loading="lazy" allowfullscreen></iframe>';
    }

    private static function image(string $tag, callable $copyImage): string
    {
        $copy = $copyImage(self::attribute($tag, 'src'));

        if (!$copy) {
            return $tag;
        }

        return '<img src="' . self::escape($copy->path) . '" alt="' . self::escape(self::attribute($tag, 'alt')) . '"'
            . ' width="' . $copy->width . '" height="' . $copy->height . '" loading="lazy">';
    }

    private static function attribute(string $tag, string $name): string
    {
        return preg_match('~\s' . $name . '="([^"]*)"~i', $tag, $match) ? html_entity_decode($match[1], ENT_QUOTES | ENT_HTML5) : '';
    }

    private static function escape(string $text): string
    {
        return htmlspecialchars($text, ENT_QUOTES);
    }
}
