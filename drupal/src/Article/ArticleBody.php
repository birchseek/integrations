<?php

declare(strict_types=1);

namespace Drupal\birchseek\Article;

use Drupal\birchseek\Media\Image;
use Drupal\Component\Utility\Html;
use Drupal\Component\Utility\Xss;

/**
 * Makes the HTML of an article safe and points its images at the local copies.
 */
final class ArticleBody {

  private const VIDEO = '~<iframe\b[^>]*\bsrc="(https://www\.youtube-nocookie\.com/embed/[\w-]+)"[^>]*>\s*</iframe>~i';

  /**
   * Prepares the HTML for a formatted text field.
   *
   * @param string $html
   *   The HTML from BirchSeek.
   * @param callable(string): ?\Drupal\birchseek\Media\Image $copy_image
   *   Gives the copy of an image URL, or NULL to keep the URL.
   */
  public static function prepare(string $html, callable $copy_image): string {
    $videos = [];
    $html = preg_replace_callback(self::VIDEO, function (array $match) use (&$videos) {
      $videos[] = self::video($match[1], self::attribute($match[0], 'title'));
      return '[birchseek-video-' . (count($videos) - 1) . ']';
    }, $html);

    // The filter takes out the style attribute. These are the classes that the
    // editor and the "Align" styles of Drupal core use.
    $html = preg_replace('~ style="text-align: (left|center|right)"~', ' class="text-align-$1"', $html);
    $html = Xss::filterAdmin($html);

    $html = preg_replace_callback('~<img\b[^>]*>~i', fn (array $match) => self::image($match[0], $copy_image), $html);
    foreach ($videos as $index => $video) {
      $html = str_replace("[birchseek-video-$index]", $video, $html);
    }
    return trim($html);
  }

  /**
   * The embed of a YouTube video.
   */
  private static function video(string $url, string $title): string {
    return '<iframe src="' . $url . '" title="' . Html::escape($title) . '" width="560" height="315" loading="lazy" allowfullscreen></iframe>';
  }

  /**
   * An image tag that shows the local copy.
   */
  private static function image(string $tag, callable $copy_image): string {
    $copy = $copy_image(self::attribute($tag, 'src'));
    if (!$copy instanceof Image) {
      return $tag;
    }
    // With the two data attributes, Drupal knows that the text uses the file.
    return sprintf(
      '<img src="%s" alt="%s" width="%d" height="%d" loading="lazy" data-entity-type="file" data-entity-uuid="%s">',
      Html::escape($copy->path),
      Html::escape(self::attribute($tag, 'alt')),
      $copy->width,
      $copy->height,
      $copy->uuid,
    );
  }

  /**
   * The decoded value of an attribute.
   */
  private static function attribute(string $tag, string $name): string {
    return preg_match('~\s' . $name . '="([^"]*)"~i', $tag, $match) ? Html::decodeEntities($match[1]) : '';
  }

}
