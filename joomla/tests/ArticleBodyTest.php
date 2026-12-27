<?php

namespace BirchSeek\Plugin\System\Birchseek\Tests;

use BirchSeek\Plugin\System\Birchseek\Article\ArticleBody;
use BirchSeek\Plugin\System\Birchseek\Media\Image;
use PHPUnit\Framework\TestCase;

final class ArticleBodyTest extends TestCase
{
    public function testUsesTheCopyOfAnImage(): void
    {
        $asked = [];
        $html  = ArticleBody::prepare(
            '<p><img src="https://api.birchseek.com/m/a.webp?x=1&amp;y=2" alt="A &quot;b&quot; &lt;c&gt;" /></p>',
            static function (string $url) use (&$asked) {
                $asked[] = $url;

                return new Image('images/birchseek/a.webp', 800, 450);
            }
        );

        self::assertSame(['https://api.birchseek.com/m/a.webp?x=1&y=2'], $asked);
        self::assertSame(
            '<p><img src="images/birchseek/a.webp" alt="A &quot;b&quot; &lt;c&gt;" width="800" height="450" loading="lazy"></p>',
            $html
        );
    }

    public function testKeepsTheUrlWhenThereIsNoCopy(): void
    {
        $html = self::prepare('<p><img src="https://example.com/a.png" alt="A" /></p>');

        self::assertStringContainsString('src="https://example.com/a.png"', $html);
    }

    public function testKeepsTheYouTubeVideoOnly(): void
    {
        $html = self::prepare(
            '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A &amp; B" onload="x()" allowfullscreen></iframe>'
            . '<iframe src="https://example.com/embed/dQw4w9WgXcQ"></iframe>'
            . '<iframe src="https://www.youtube-nocookie.com.example.com/embed/dQw4w9WgXcQ"></iframe>'
        );

        self::assertSame(1, substr_count($html, '<iframe'));
        self::assertStringContainsString('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A &amp; B"', $html);
        self::assertStringNotContainsString('onload', $html);
    }

    public function testTakesOutScripts(): void
    {
        $html = self::prepare('<p onclick="x()">Text<script>alert(1)</script> <a href="javascript:x()">link</a></p>');

        self::assertStringNotContainsString('<script', $html);
        self::assertStringNotContainsString('onclick', $html);
        self::assertStringNotContainsString('javascript:', $html);
    }

    public function testKeepsCodeSamplesAndTables(): void
    {
        $code  = '<pre><code class="language-html">&lt;script src=&quot;a.js&quot;&gt;&lt;/script&gt; $a &amp;&amp; $b</code></pre>';
        $table = '<table><thead><tr><th style="text-align: right">A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>';

        self::assertSame($code . $table, self::prepare($code . $table));
    }

    public function testSplitsAfterTheFirstParagraph(): void
    {
        self::assertSame(['<p>One.</p>', '<p>Two.</p>'], ArticleBody::split("<p>One.</p>\n<p>Two.</p>"));
        self::assertSame(['<h2>One</h2><p>Two.</p>', ''], ArticleBody::split('<h2>One</h2><p>Two.</p>'));
    }

    private static function prepare(string $html): string
    {
        return ArticleBody::prepare($html, static fn () => null);
    }
}
