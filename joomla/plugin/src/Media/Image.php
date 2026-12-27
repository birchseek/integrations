<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Media;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * An image in the media folder.
 */
final class Image
{
    /**
     * @param   string  $path  From the site root, for example images/birchseek/<sha256>.webp
     */
    public function __construct(
        public readonly string $path,
        public readonly int $width,
        public readonly int $height
    ) {
    }

    /**
     * The value that a media field saves.
     */
    public function fieldValue(): string
    {
        return $this->path . '#joomlaImage://local-' . $this->path . '?width=' . $this->width . '&height=' . $this->height;
    }
}
