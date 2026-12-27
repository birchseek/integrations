<?php

declare(strict_types=1);

namespace Drupal\birchseek\Media;

/**
 * An image in the file system of the site.
 *
 * The path starts with a slash. The URL has the host name.
 */
final class Image {

  public function __construct(
    public readonly int $fileId,
    public readonly string $uuid,
    public readonly string $path,
    public readonly string $url,
    public readonly int $width,
    public readonly int $height,
  ) {}

}
