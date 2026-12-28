<?php

declare(strict_types=1);

namespace Drupal\Tests\birchseek\Unit;

use Drupal\birchseek\Article\Article;
use Drupal\birchseek\Webhook\InvalidPayloadException;
use Drupal\Tests\UnitTestCase;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\Group;

/**
 * Tests how an article is read from the body of a request.
 *
 * @group birchseek
 */
#[CoversClass(Article::class)]
#[Group('birchseek')]
final class ArticleTest extends UnitTestCase {

  private const ARTICLE = [
    'id' => '0197F9C8-1a2b-7d4e-8f3c-5b6a7c8d9e0f',
    'title' => 'A title',
    'slug' => 'a-title',
    'html' => '<p>Text.</p>',
  ];

  /**
   * Tests an article with all fields.
   */
  public function testAllFields(): void {
    $hash = str_repeat('a', 64);
    $article = Article::fromPayload(self::ARTICLE + [
      'tags' => ['one', ' ', 3, 'two'],
      'published_at' => '2026-12-27T09:30:00.000Z',
      'meta' => ['title' => 'SEO title', 'description' => 'Description'],
      'featured_image' => ['url' => 'https://api.birchseek.com/m/a.webp', 'alt' => 'Alt', 'sha256' => $hash],
      'images' => [['url' => 'https://api.birchseek.com/m/b.webp', 'sha256' => '../../x'], 'no image'],
      'schema' => ['@context' => 'https://schema.org', '@graph' => []],
    ]);

    $this->assertSame('0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f', $article->id);
    $this->assertSame(['one', 'two'], $article->tags);
    $this->assertSame('Description', $article->summary);
    $this->assertSame(gmmktime(9, 30, 0, 12, 27, 2026), $article->publishedAt);
    $this->assertSame(['https://api.birchseek.com/m/a.webp' => $hash], $article->imageHashes);
    $this->assertSame('{"@context":"https://schema.org","@graph":[]}', $article->jsonLd);
  }

  /**
   * Tests an article with the required fields only.
   */
  public function testRequiredFieldsOnly(): void {
    $article = Article::fromPayload(self::ARTICLE + ['featured_image' => NULL, 'published_at' => NULL]);
    $this->assertSame('', $article->imageUrl);
    $this->assertSame([], $article->tags);
    $this->assertNull($article->publishedAt);
    $this->assertNull($article->jsonLd);
  }

  /**
   * Tests that the opening h1 goes only when it repeats the title.
   */
  public function testOpeningHeading(): void {
    $cases = [
      ["Tom & Jerry's", "<h1>Tom &amp; jerry's</h1>\n<p>Text</p>", '<p>Text</p>'],
      ['Title', '<h1>Other</h1><p>Text</p>', '<h1>Other</h1><p>Text</p>'],
      ['Title', '<p>Text</p><h1>Title</h1>', '<p>Text</p><h1>Title</h1>'],
    ];
    foreach ($cases as [$title, $html, $expected]) {
      $article = Article::fromPayload(['title' => $title, 'html' => $html] + self::ARTICLE);
      $this->assertSame($expected, $article->html);
    }
  }

  /**
   * Tests bodies that are not an article.
   */
  public function testInvalidArticles(): void {
    $cases = [
      NULL,
      'article',
      ['id' => '42'] + self::ARTICLE,
      ['title' => ' '] + self::ARTICLE,
      ['slug' => ['a']] + self::ARTICLE,
      ['html' => NULL] + self::ARTICLE,
    ];
    foreach ($cases as $index => $case) {
      try {
        Article::fromPayload($case);
        $this->fail("Case $index is accepted.");
      }
      catch (InvalidPayloadException $e) {
        $this->assertNotSame('', $e->getMessage());
      }
    }
  }

}
