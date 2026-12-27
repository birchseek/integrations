<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

use Joomla\CMS\Component\ComponentHelper;
use Joomla\CMS\Router\Route;
use Joomla\Component\Content\Site\Helper\RouteHelper;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

final class ArticleUrl
{
    /**
     * The public https address. BirchSeek works with https sites only.
     */
    public static function of(int $id, string $alias, int $categoryId, string $language): string
    {
        if ($language === '*') {
            // The address without a language is not complete on a multilingual site.
            $language = ComponentHelper::getParams('com_languages')->get('site', 'en-GB');
        }

        return Route::link(
            'site',
            RouteHelper::getArticleRoute($id . ':' . $alias, $categoryId, $language),
            false,
            Route::TLS_FORCE,
            true
        );
    }
}
