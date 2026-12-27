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
use BirchSeek\Plugin\System\Birchseek\Media\ImageLibrary;
use Joomla\CMS\Application\ApplicationHelper;
use Joomla\CMS\Application\SiteApplication;
use Joomla\CMS\Component\ComponentHelper;
use Joomla\CMS\Factory;
use Joomla\CMS\Language\LanguageHelper;
use Joomla\CMS\Language\Multilanguage;
use Joomla\CMS\Language\Text;
use Joomla\CMS\Table\Content;
use Joomla\CMS\User\UserFactoryInterface;
use Joomla\Database\DatabaseInterface;
use Joomla\Registry\Registry;
use Joomla\String\StringHelper;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * Creates and updates articles through the article model of com_content.
 */
final class ArticleWriter
{
    private const PUBLISHED = 1;

    private const ARCHIVED = 2;

    public function __construct(
        private readonly SiteApplication $app,
        private readonly DatabaseInterface $db,
        private readonly UserFactoryInterface $users,
        private readonly ArticleLinks $links,
        private readonly ImageLibrary $images,
        private readonly ArticleDefaults $defaults
    ) {
    }

    /**
     * @throws  SetupError
     */
    public function checkDefaults(): void
    {
        if (!$this->users->loadUserById($this->defaults->authorId)->id) {
            throw new SetupError(Text::_('PLG_SYSTEM_BIRCHSEEK_ERROR_AUTHOR'));
        }

        $category = $this->app->bootComponent('com_categories')->getMVCFactory()->createTable('Category', 'Administrator');

        if (!$category->load(['id' => $this->defaults->categoryId, 'extension' => 'com_content'])) {
            throw new SetupError(Text::_('PLG_SYSTEM_BIRCHSEEK_ERROR_CATEGORY'));
        }
    }

    /**
     * @return  array{id: string, status: string, url: string}
     */
    public function write(Article $article): array
    {
        $this->checkDefaults();

        // The model writes the current user into modified_by and the action log.
        $this->app->loadIdentity($this->users->loadUserById($this->defaults->authorId));

        $contentId = $this->links->findContentId($article->id);
        $current   = $this->load($contentId);
        $fields    = $this->contentFields($article, $current);
        $fields   += $contentId ? $this->keptFields($current) : $this->newFields($article);

        try {
            $contentId = $this->save($fields);
        } catch (\Throwable $e) {
            // Another plugin can fail after the article is stored. Without the link, the next try makes a copy.
            $contentId = $contentId ?: $this->findByAlias($fields['alias']);

            throw $e;
        } finally {
            if ($contentId) {
                $this->links->save($article->id, $contentId, $article->jsonLd);
            }
        }

        $saved = $this->load($contentId);

        return [
            'id'     => (string) $contentId,
            'status' => $this->isPublic($saved) ? 'published' : 'draft',
            'url'    => ArticleUrl::of($contentId, $saved->alias, (int) $saved->catid, $saved->language),
        ];
    }

    /**
     * What each delivery replaces.
     */
    private function contentFields(Article $article, Content $current): array
    {
        $copy           = fn (string $url): ?Image => $this->images->copy($url, $article->imageHashes[$url] ?? '');
        [$intro, $full] = ArticleBody::split(ArticleBody::prepare($article->html, $copy));

        $fields = [
            'title'     => mb_substr($article->title, 0, 255),
            'introtext' => $intro,
            'fulltext'  => $full,
            'metadesc'  => $article->description,
            'attribs'   => ['article_page_title' => $article->seoTitle] + (new Registry($current->attribs))->toArray(),
        ];

        if ($article->imageUrl !== '') {
            $image            = $copy($article->imageUrl)?->fieldValue() ?? $article->imageUrl;
            $fields['images'] = [
                'image_intro'        => $image,
                'image_intro_alt'    => $article->imageAlt,
                'image_fulltext'     => $image,
                'image_fulltext_alt' => $article->imageAlt,
            ] + (new Registry($current->images))->toArray();
        }

        return $fields;
    }

    private function newFields(Article $article): array
    {
        $fields = [
            'id'         => 0,
            'alias'      => $this->freeAlias($article->slug),
            'catid'      => $this->defaults->categoryId,
            'created_by' => $this->defaults->authorId,
            'access'     => (int) $this->app->get('access', 1),
            'language'   => $this->language($article->locale),
            'publish_up' => $this->publishTime($article->publishedAt),
            'metakey'    => '',
            'metadata'   => ['robots' => '', 'author' => '', 'rights' => ''],
            'tags'       => (new Tags($this->app))->findOrCreate($article->tags),
        ];

        // With workflows on, com_content refuses a state: the workflow sets it.
        if (!ComponentHelper::getParams('com_content')->get('workflow_enabled')) {
            $fields['state'] = (int) $this->defaults->publish;
        }

        return $fields;
    }

    private function keptFields(Content $current): array
    {
        return [
            'id'    => (int) $current->id,
            'catid' => (int) $current->catid,
            // The model takes off each tag that it does not get.
            'tags'  => array_filter(explode(',', (string) $current->getTagsHelper()->getTagIds($current->id, 'com_content.article'))),
        ];
    }

    private function save(array $fields): int
    {
        // The model finds its form through this constant, which Joomla sets only when it renders a component.
        \defined('JPATH_COMPONENT') || \define('JPATH_COMPONENT', JPATH_ADMINISTRATOR . '/components/com_content');

        $model = $this->app->bootComponent('com_content')->getMVCFactory()
            ->createModel('Article', 'Administrator', ['ignore_request' => true]);

        if (!$model->save($fields)) {
            throw new \RuntimeException((string) $model->getError());
        }

        return (int) $model->getState('article.id');
    }

    private function load(int $contentId): Content
    {
        $table = $this->app->bootComponent('com_content')->getMVCFactory()->createTable('Article', 'Administrator');

        if ($contentId) {
            $table->load($contentId);
        }

        return $table;
    }

    private function freeAlias(string $slug): string
    {
        $alias = ApplicationHelper::stringURLSafe($slug);

        while ($this->findByAlias($alias)) {
            $alias = StringHelper::increment($alias, 'dash');
        }

        return $alias;
    }

    private function findByAlias(string $alias): int
    {
        $table = $this->load(0);

        return $table->load(['alias' => $alias, 'catid' => $this->defaults->categoryId]) ? (int) $table->id : 0;
    }

    private function language(string $locale): string
    {
        return Multilanguage::isEnabled() && \array_key_exists($locale, LanguageHelper::getContentLanguages()) ? $locale : '*';
    }

    private function publishTime(string $publishedAt): string
    {
        $now = Factory::getDate();

        try {
            $time = Factory::getDate($publishedAt ?: 'now');
        } catch (\Exception) {
            $time = $now;
        }

        return min($time, $now)->toSql();
    }

    private function isPublic(Content $content): bool
    {
        $now = Factory::getDate()->toSql();

        return \in_array((int) $content->state, [self::PUBLISHED, self::ARCHIVED], true)
            && (!$content->publish_up || $content->publish_up <= $now)
            && (!$content->publish_down || $content->publish_down > $now);
    }
}
