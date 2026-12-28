<?php

declare(strict_types=1);

namespace Drupal\birchseek\Article;

/**
 * The body of an article starts with its title as an h1.
 *
 * The site prints the title itself, so this heading would show it two times.
 */
final class OpeningHeading {

  /**
   * Removes the opening h1 when it repeats the title.
   */
  public static function removeFromHtml(string $html, string $title): string {
    $found = preg_match('~^\s*<h1\b[^>]*>(.*?)</h1>\s*~is', $html, $match);

    return $found && self::isSame(strip_tags($match[1]), $title) ? substr($html, strlen($match[0])) : $html;
  }

  /**
   * Compares a heading with the title.
   */
  private static function isSame(string $heading, string $title): bool {
    return self::normalize($heading) === self::normalize($title);
  }

  /**
   * Plain text in lower case.
   */
  private static function normalize(string $text): string {
    return mb_strtolower(trim(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8')));
  }

}
