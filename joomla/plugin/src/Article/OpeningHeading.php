<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * The body of an article starts with its title as an h1. The site prints the title itself.
 */
final class OpeningHeading
{
    public static function removeFromHtml(string $html, string $title): string
    {
        $found = preg_match('~^\s*<h1\b[^>]*>(.*?)</h1>\s*~is', $html, $match);

        return $found && self::isSame(strip_tags($match[1]), $title) ? substr($html, \strlen($match[0])) : $html;
    }

    private static function isSame(string $heading, string $title): bool
    {
        return self::normalize($heading) === self::normalize($title);
    }

    private static function normalize(string $text): string
    {
        return mb_strtolower(trim(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8')));
    }
}
