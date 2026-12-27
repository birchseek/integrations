<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

use Joomla\Registry\Registry;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * What a new article gets. An update keeps what a person set.
 */
final class ArticleDefaults
{
    public function __construct(
        public readonly int $authorId,
        public readonly int $categoryId,
        public readonly bool $publish
    ) {
    }

    public static function fromParams(Registry $params): self
    {
        return new self((int) $params->get('author'), (int) $params->get('catid'), (int) $params->get('state') === 1);
    }
}
