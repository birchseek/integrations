<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Media;

use Joomla\CMS\Application\CMSApplication;
use Joomla\CMS\Component\ComponentHelper;
use Joomla\CMS\Log\Log;
use Joomla\Http\HttpFactory;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * Copies images from BirchSeek into the media folder.
 */
final class ImageLibrary
{
    private const HOST = 'api.birchseek.com';

    private const FOLDER = 'birchseek';

    private const EXTENSIONS = [
        'image/webp' => 'webp',
        'image/png'  => 'png',
        'image/jpeg' => 'jpg',
        'image/gif'  => 'gif',
        'image/avif' => 'avif',
    ];

    private const MAX_BYTES = 10 * 1024 * 1024;

    private const TIMEOUT_SECONDS = 10;

    // BirchSeek waits 30 seconds for the answer.
    private const TOTAL_SECONDS = 20;

    private readonly string $root;

    private readonly float $deadline;

    public function __construct(private readonly CMSApplication $app)
    {
        $this->root     = trim((string) ComponentHelper::getParams('com_media')->get('image_path', 'images'), '/');
        $this->deadline = microtime(true) + self::TOTAL_SECONDS;
    }

    /**
     * @param   string  $sha256  The hash of the file when it is known, or an empty string
     *
     * @return  ?Image  Null when the URL is not a BirchSeek image or the copy failed
     */
    public function copy(string $url, string $sha256): ?Image
    {
        if (!self::isAllowed($url)) {
            return null;
        }

        try {
            return $this->find($sha256) ?? $this->store($this->download($url));
        } catch (\Throwable $e) {
            Log::add('BirchSeek image ' . $url . ': ' . $e->getMessage(), Log::WARNING, 'plg_system_birchseek');

            return null;
        }
    }

    public static function isAllowed(string $url): bool
    {
        $parts = parse_url($url);

        return \is_array($parts)
            && ($parts['scheme'] ?? '') === 'https'
            && ($parts['host'] ?? '') === self::HOST
            && !isset($parts['port'])
            && !isset($parts['user']);
    }

    private function find(string $sha256): ?Image
    {
        foreach ($sha256 === '' ? [] : self::EXTENSIONS as $extension) {
            $path = "$this->root/" . self::FOLDER . "/$sha256.$extension";

            if (is_file(JPATH_ROOT . '/' . $path)) {
                [$width, $height] = getimagesize(JPATH_ROOT . '/' . $path) ?: [0, 0];

                return new Image($path, $width, $height);
            }
        }

        return null;
    }

    private function download(string $url): string
    {
        if (microtime(true) > $this->deadline) {
            throw new \RuntimeException('no time left for this delivery');
        }

        $http = (new HttpFactory())->getHttp([
            'follow_location' => false,
            'transport.curl'  => [
                CURLOPT_NOPROGRESS       => false,
                CURLOPT_PROGRESSFUNCTION => static fn ($curl, $total, $received) => (int) ($received > self::MAX_BYTES),
            ],
        ], ['curl']);
        $response = $http->get($url, ['Accept' => implode(', ', array_keys(self::EXTENSIONS))], self::TIMEOUT_SECONDS);

        if ($response->getStatusCode() !== 200) {
            throw new \RuntimeException('HTTP status ' . $response->getStatusCode());
        }

        return (string) $response->getBody();
    }

    private function store(string $bytes): Image
    {
        $type      = getimagesizefromstring($bytes)['mime'] ?? '';
        $extension = self::EXTENSIONS[$type] ?? throw new \RuntimeException('the file is not an allowed image type');
        $sha256    = hash('sha256', $bytes);

        if ($image = $this->find($sha256)) {
            return $image;
        }

        $media   = $this->app->bootComponent('com_media')->getMVCFactory()->createModel('Api', 'Administrator');
        $adapter = 'local-' . $this->root;

        if (!is_dir(JPATH_ROOT . "/$this->root/" . self::FOLDER)) {
            $media->createFolder($adapter, self::FOLDER, '/', true);
        }

        $media->createFile($adapter, "$sha256.$extension", '/' . self::FOLDER, $bytes, true);

        return $this->find($sha256) ?? throw new \RuntimeException('the media folder did not take the file');
    }
}
