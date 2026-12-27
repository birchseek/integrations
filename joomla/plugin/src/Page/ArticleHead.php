<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Page;

use BirchSeek\Plugin\System\Birchseek\Article\ArticleLinks;
use BirchSeek\Plugin\System\Birchseek\Article\ArticleUrl;
use Joomla\CMS\Application\SiteApplication;
use Joomla\CMS\Document\Document;
use Joomla\CMS\Document\ErrorDocument;
use Joomla\CMS\Document\HtmlDocument;
use Joomla\CMS\HTML\HTMLHelper;
use Joomla\CMS\Uri\Uri;
use Joomla\Registry\Registry;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * The structured data, social tags and canonical link of a BirchSeek article.
 */
final class ArticleHead
{
    public function __construct(private readonly SiteApplication $app, private readonly ArticleLinks $links)
    {
    }

    public function add(Document $document, bool $withSocialTags): void
    {
        $contentId = $this->shownArticle($document);
        $page      = $contentId ? $this->links->findPage($contentId) : null;

        if (!$page) {
            return;
        }

        if ($page->json_ld) {
            $document->getWebAssetManager()->addInlineScript(
                str_replace('<', '\u003c', $page->json_ld),
                ['name' => 'inline.birchseek-schema'],
                ['type' => 'application/ld+json']
            );
        }

        if ($withSocialTags) {
            $url = ArticleUrl::of($contentId, $page->alias, (int) $page->catid, $page->language);
            $this->addCanonical($document, $url);
            $this->addSocialTags($document, $url, new Registry($page->images));
        }
    }

    private function shownArticle(Document $document): int
    {
        $input = $this->app->getInput();

        if (!$document instanceof HtmlDocument || $document instanceof ErrorDocument || $this->isRefused()) {
            return 0;
        }

        return $input->getCmd('option') === 'com_content' && $input->getCmd('view') === 'article' ? $input->getInt('id') : 0;
    }

    /**
     * For a page that the visitor may not read, com_content sets a 403 header and still renders.
     */
    private function isRefused(): bool
    {
        foreach ($this->app->getHeaders() as $header) {
            if (strtolower($header['name']) === 'status' && (int) $header['value'] >= 400) {
                return true;
            }
        }

        return false;
    }

    private function addCanonical(HtmlDocument $document, string $url): void
    {
        if (!\in_array('canonical', array_column($document->_links, 'relation'), true)) {
            $document->addHeadLink(htmlspecialchars($url), 'canonical');
        }
    }

    private function addSocialTags(HtmlDocument $document, string $url, Registry $images): void
    {
        // Another extension makes the tags.
        if ($document->getMetaData('og:title', 'property')) {
            return;
        }

        $document->setMetaData('og:type', 'article', 'property');
        $document->setMetaData('og:title', $document->getTitle(), 'property');
        $document->setMetaData('og:description', $document->getDescription(), 'property');
        $document->setMetaData('og:url', $url, 'property');
        $document->setMetaData('og:site_name', $this->app->get('sitename'), 'property');

        $image = HTMLHelper::_('cleanImageURL', (string) $images->get('image_fulltext'))->url;

        if ($image) {
            $document->setMetaData('og:image', preg_match('~^https?://~', $image) ? $image : Uri::root() . $image, 'property');
            $document->setMetaData('og:image:alt', (string) $images->get('image_fulltext_alt'), 'property');
            $document->setMetaData('twitter:card', 'summary_large_image');
        }
    }
}
