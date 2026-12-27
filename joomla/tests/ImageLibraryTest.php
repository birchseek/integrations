<?php

namespace BirchSeek\Plugin\System\Birchseek\Tests;

use BirchSeek\Plugin\System\Birchseek\Media\Image;
use BirchSeek\Plugin\System\Birchseek\Media\ImageLibrary;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ImageLibraryTest extends TestCase
{
    public static function urls(): iterable
    {
        yield ['https://api.birchseek.com/m/a.webp', true];
        yield ['http://api.birchseek.com/m/a.webp', false];
        yield ['https://api.birchseek.com:8443/m/a.webp', false];
        yield ['https://user@api.birchseek.com/m/a.webp', false];
        yield ['https://api.birchseek.com.example.com/m/a.webp', false];
        yield ['https://example.com/api.birchseek.com', false];
        yield ['//api.birchseek.com/m/a.webp', false];
        yield ['images/a.webp', false];
        yield ['', false];
    }

    #[DataProvider('urls')]
    public function testOnlyBirchSeekImagesAreCopied(string $url, bool $expected): void
    {
        self::assertSame($expected, ImageLibrary::isAllowed($url));
    }

    public function testMediaFieldValue(): void
    {
        self::assertSame(
            'images/birchseek/a.webp#joomlaImage://local-images/birchseek/a.webp?width=800&height=450',
            (new Image('images/birchseek/a.webp', 800, 450))->fieldValue()
        );
    }
}
