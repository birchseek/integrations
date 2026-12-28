<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Article;

use BirchSeek\Plugin\System\Birchseek\Webhook\InvalidPayload;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * The parts of an article.published body that Joomla has a place for.
 */
final class Article
{
    /**
     * @param   string[]               $tags
     * @param   array<string, string>  $imageHashes  SHA-256 by image URL
     */
    private function __construct(
        public readonly string $id,
        public readonly string $title,
        public readonly string $slug,
        public readonly string $html,
        public readonly string $seoTitle,
        public readonly string $description,
        public readonly array $tags,
        public readonly string $locale,
        public readonly string $publishedAt,
        public readonly string $imageUrl,
        public readonly string $imageAlt,
        public readonly array $imageHashes,
        public readonly ?string $jsonLd
    ) {
    }

    public static function fromPayload(mixed $data): self
    {
        if (!\is_array($data)) {
            throw new InvalidPayload('The article is missing.');
        }

        $id = strtolower(self::text($data, 'id'));

        if (!preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/', $id)) {
            throw new InvalidPayload('article.id is not a UUID.');
        }

        foreach (['title', 'slug', 'html'] as $field) {
            if (trim(self::text($data, $field)) === '') {
                throw new InvalidPayload("article.$field is missing.");
            }
        }

        $meta     = self::list($data, 'meta');
        $featured = self::list($data, 'featured_image');
        $schema   = self::list($data, 'schema');

        return new self(
            $id,
            trim(self::text($data, 'title')),
            self::text($data, 'slug'),
            OpeningHeading::removeFromHtml(self::text($data, 'html'), self::text($data, 'title')),
            trim(self::text($meta, 'title')),
            trim(self::text($meta, 'description')),
            array_values(array_filter(self::list($data, 'tags'), static fn ($tag) => \is_string($tag) && trim($tag) !== '')),
            self::text($data, 'locale'),
            self::text($data, 'published_at'),
            self::text($featured, 'url'),
            self::text($featured, 'alt'),
            self::hashes([$featured, ...self::list($data, 'images')]),
            $schema ? json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : null
        );
    }

    private static function text(array $data, string $key): string
    {
        return \is_string($data[$key] ?? null) ? $data[$key] : '';
    }

    private static function list(array $data, string $key): array
    {
        return \is_array($data[$key] ?? null) ? $data[$key] : [];
    }

    private static function hashes(array $images): array
    {
        $hashes = [];

        foreach (array_filter($images, 'is_array') as $image) {
            if (preg_match('/^[0-9a-f]{64}$/', self::text($image, 'sha256'))) {
                $hashes[self::text($image, 'url')] = $image['sha256'];
            }
        }

        return $hashes;
    }
}
