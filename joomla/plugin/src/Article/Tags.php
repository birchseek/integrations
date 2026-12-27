<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

use Joomla\CMS\Application\CMSApplication;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * Tags of com_tags, by title.
 */
final class Tags
{
    public function __construct(private readonly CMSApplication $app)
    {
    }

    /**
     * @param   string[]  $titles
     *
     * @return  string[]  Tag IDs
     */
    public function findOrCreate(array $titles): array
    {
        return array_values(array_filter(array_map($this->id(...), $titles)));
    }

    private function id(string $title): string
    {
        $table = $this->app->bootComponent('com_tags')->getMVCFactory()->createTable('Tag', 'Administrator');
        $title = mb_substr(trim($title), 0, 255);

        if ($table->load(['title' => $title])) {
            return (string) $table->id;
        }

        $table->setLocation($table->getRootId(), 'last-child');
        $saved = $table->save([
            'title'       => $title,
            'alias'       => '',
            'description' => '',
            'published'   => 1,
            'access'      => (int) $this->app->get('access', 1),
            'language'    => '*',
            'params'      => '{}',
            'metadata'    => '{}',
            'images'      => '{}',
            'urls'        => '{}',
        ]);

        if (!$saved) {
            // Two titles can give the same alias. The article is worth more than one tag.
            return '';
        }

        $table->rebuildPath($table->id);

        return (string) $table->id;
    }
}
