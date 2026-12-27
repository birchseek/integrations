<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

use Joomla\Database\DatabaseInterface;
use Joomla\Database\ParameterType;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * Which Joomla article belongs to which BirchSeek article, and its structured data.
 */
final class ArticleLinks
{
    private const TABLE = '#__birchseek_articles';

    public function __construct(private readonly DatabaseInterface $db)
    {
    }

    /**
     * The ID of the Joomla article, or 0 when there is none or a person deleted it.
     */
    public function findContentId(string $articleId): int
    {
        $query = $this->db->createQuery()
            ->select($this->db->quoteName('c.id'))
            ->from($this->db->quoteName(self::TABLE, 'a'))
            ->join('INNER', $this->db->quoteName('#__content', 'c'), $this->db->quoteName('c.id') . ' = ' . $this->db->quoteName('a.content_id'))
            ->where($this->db->quoteName('a.article_id') . ' = :article')
            ->bind(':article', $articleId);

        return (int) $this->db->setQuery($query)->loadResult();
    }

    /**
     * @return  ?object  With json_ld, images, alias, catid and language
     */
    public function findPage(int $contentId): ?object
    {
        $query = $this->db->createQuery()
            ->select($this->db->quoteName(['a.json_ld', 'c.images', 'c.alias', 'c.catid', 'c.language']))
            ->from($this->db->quoteName(self::TABLE, 'a'))
            ->join('INNER', $this->db->quoteName('#__content', 'c'), $this->db->quoteName('c.id') . ' = ' . $this->db->quoteName('a.content_id'))
            ->where($this->db->quoteName('a.content_id') . ' = :content')
            ->bind(':content', $contentId, ParameterType::INTEGER);

        return $this->db->setQuery($query)->loadObject();
    }

    public function save(string $articleId, int $contentId, ?string $jsonLd): void
    {
        $query = $this->db->createQuery()
            ->delete($this->db->quoteName(self::TABLE))
            ->where($this->db->quoteName('article_id') . ' = :article')
            ->bind(':article', $articleId);
        $this->db->setQuery($query)->execute();

        $row = (object) ['article_id' => $articleId, 'content_id' => $contentId, 'json_ld' => $jsonLd];
        $this->db->insertObject(self::TABLE, $row);
    }
}
