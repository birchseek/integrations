<?php

declare(strict_types=1);

namespace Drupal\Tests\birchseek\Unit;

use Drupal\birchseek\Article\ArticleBody;
use Drupal\birchseek\Media\Image;
use Drupal\birchseek\Media\ImageLibrary;
use Drupal\Tests\UnitTestCase;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\Group;

/**
 * Tests the HTML that goes into the text field.
 *
 * @group birchseek
 */
#[CoversClass(ArticleBody::class)]
#[Group('birchseek')]
final class ArticleBodyTest extends UnitTestCase {

  /**
   * Tests that an image shows the local copy.
   */
  public function testImageCopy(): void {
    $asked = [];
    $html = ArticleBody::prepare(
      '<p><img src="https://api.birchseek.com/m/a.webp?x=1&amp;y=2" alt="A &quot;b&quot; &lt;c&gt;" /></p>',
      function (string $url) use (&$asked) {
        $asked[] = $url;
        return new Image(7, 'the-uuid', '/sites/default/files/birchseek/a.webp', 'https://example.com/a.webp', 800, 450);
      },
    );

    $this->assertSame(['https://api.birchseek.com/m/a.webp?x=1&y=2'], $asked);
    $this->assertSame('<p><img src="/sites/default/files/birchseek/a.webp" alt="A &quot;b&quot; &lt;c&gt;" width="800" height="450" loading="lazy" data-entity-type="file" data-entity-uuid="the-uuid"></p>', $html);
  }

  /**
   * Tests that an image without a copy keeps its URL.
   */
  public function testImageWithoutCopy(): void {
    $this->assertStringContainsString('src="https://example.com/a.png"', $this->prepare('<p><img src="https://example.com/a.png" alt="A" /></p>'));
  }

  /**
   * Tests that only the YouTube embed stays.
   */
  public function testFrames(): void {
    $html = $this->prepare('<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A &amp; B" onload="x()" allowfullscreen></iframe>'
      . '<iframe src="https://example.com/embed/dQw4w9WgXcQ"></iframe>'
      . '<iframe src="https://www.youtube-nocookie.com.example.com/embed/dQw4w9WgXcQ"></iframe>');

    $this->assertSame(1, substr_count($html, '<iframe'));
    $this->assertStringContainsString('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A &amp; B"', $html);
    $this->assertStringNotContainsString('onload', $html);
  }

  /**
   * Tests that scripts and event attributes go.
   */
  public function testScripts(): void {
    $html = $this->prepare('<p onclick="x()">Text<script>alert(1)</script> <a href="javascript:x()">link</a></p>');
    $this->assertStringNotContainsString('<script', $html);
    $this->assertStringNotContainsString('onclick', $html);
    $this->assertStringNotContainsString('javascript:', $html);
  }

  /**
   * Tests that code samples and tables stay as they are.
   */
  public function testCodeAndTables(): void {
    $code = '<pre><code class="language-html">&lt;script src=&quot;a.js&quot;&gt;&lt;/script&gt; $a &amp;&amp; $b</code></pre>';
    $this->assertSame($code, $this->prepare($code));

    $this->assertSame(
      '<table><thead><tr><th class="text-align-right">A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
      $this->prepare('<table><thead><tr><th style="text-align: right">A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>'),
    );
  }

  /**
   * Tests which images are copied.
   */
  public function testImageHosts(): void {
    $this->assertTrue(ImageLibrary::isAllowed('https://api.birchseek.com/m/a.webp'));
    $refused = [
      'http://api.birchseek.com/m/a.webp',
      'https://api.birchseek.com:8443/m/a.webp',
      'https://user@api.birchseek.com/m/a.webp',
      'https://api.birchseek.com.example.com/m/a.webp',
      '//api.birchseek.com/m/a.webp',
      '/sites/default/files/a.webp',
      '',
    ];
    foreach ($refused as $url) {
      $this->assertFalse(ImageLibrary::isAllowed($url), $url);
    }
  }

  /**
   * Prepares HTML when no image has a copy.
   */
  private function prepare(string $html): string {
    return ArticleBody::prepare($html, fn () => NULL);
  }

}
