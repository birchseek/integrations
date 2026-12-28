<?php

namespace BirchSeek\Plugin\System\Birchseek\Tests;

use BirchSeek\Plugin\System\Birchseek\Article\Article;
use BirchSeek\Plugin\System\Birchseek\Webhook\InvalidPayload;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ArticleTest extends TestCase
{
    private const ARTICLE = [
        'id'    => '0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f',
        'title' => 'A title',
        'slug'  => 'a-title',
        'html'  => '<p>Text.</p>',
    ];

    public function testReadsAllFields(): void
    {
        $hash    = str_repeat('a', 64);
        $article = Article::fromPayload(self::ARTICLE + [
            'tags'           => ['one', '', 3, 'two'],
            'locale'         => 'en-US',
            'published_at'   => '2026-12-27T09:30:00.000Z',
            'meta'           => ['title' => 'SEO title', 'description' => 'Description'],
            'featured_image' => ['url' => 'https://api.birchseek.com/m/a.webp', 'alt' => 'Alt', 'sha256' => $hash],
            'images'         => [['url' => 'https://api.birchseek.com/m/b.webp', 'sha256' => '../../x'], 'no image'],
            'schema'         => ['@context' => 'https://schema.org', '@graph' => []],
        ]);

        self::assertSame(['one', 'two'], $article->tags);
        self::assertSame('SEO title', $article->seoTitle);
        self::assertSame('Alt', $article->imageAlt);
        self::assertSame(['https://api.birchseek.com/m/a.webp' => $hash], $article->imageHashes);
        self::assertSame('{"@context":"https://schema.org","@graph":[]}', $article->jsonLd);
    }

    public function testOptionalFieldsCanBeMissing(): void
    {
        $article = Article::fromPayload(self::ARTICLE + ['featured_image' => null, 'published_at' => null]);

        self::assertSame('', $article->imageUrl);
        self::assertSame([], $article->tags);
        self::assertNull($article->jsonLd);
    }

    public static function headings(): iterable
    {
        yield 'the title' => ["Tom & Jerry's", 'html', "<h1>Tom &amp; jerry's</h1>\n<p>Text</p>", '<p>Text</p>'];
        yield 'another h1' => ['Title', 'html', '<h1>Other</h1><p>Text</p>', '<h1>Other</h1><p>Text</p>'];
        yield 'a later h1' => ['Title', 'html', '<p>Text</p><h1>Title</h1>', '<p>Text</p><h1>Title</h1>'];
    }

    #[DataProvider('headings')]
    public function testTakesOutAnOpeningH1ThatRepeatsTheTitle(string $title, string $field, string $body, string $expected): void
    {
        $article = Article::fromPayload(['title' => $title, $field => $body] + self::ARTICLE);

        self::assertSame($expected, $article->$field);
    }

    public static function invalidArticles(): iterable
    {
        yield 'no article' => [null];
        yield 'text' => ['article'];
        yield 'an ID that is not a UUID' => [['id' => '42'] + self::ARTICLE];
        yield 'no title' => [['title' => ' '] + self::ARTICLE];
        yield 'a slug that is not text' => [['slug' => ['a']] + self::ARTICLE];
        yield 'no HTML' => [['html' => null] + self::ARTICLE];
    }

    #[DataProvider('invalidArticles')]
    public function testRefusesAnInvalidArticle(mixed $data): void
    {
        $this->expectException(InvalidPayload::class);

        Article::fromPayload($data);
    }
}
