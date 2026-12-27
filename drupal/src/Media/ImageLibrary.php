<?php

declare(strict_types=1);

namespace Drupal\birchseek\Media;

use Drupal\Component\Datetime\TimeInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\File\FileExists;
use Drupal\Core\File\FileSystemInterface;
use Drupal\Core\File\FileUrlGeneratorInterface;
use Drupal\file\FileInterface;
use Drupal\file\FileRepositoryInterface;
use GuzzleHttp\ClientInterface;
use GuzzleHttp\RequestOptions;
use Psr\Log\LoggerInterface;

/**
 * Copies images from BirchSeek into the public files.
 */
final class ImageLibrary {

  private const HOST = 'api.birchseek.com';

  private const FOLDER = 'public://birchseek';

  private const EXTENSIONS = [
    'image/webp' => 'webp',
    'image/png' => 'png',
    'image/jpeg' => 'jpg',
    'image/gif' => 'gif',
    'image/avif' => 'avif',
  ];

  private const MAX_BYTES = 10 * 1024 * 1024;

  private const TIMEOUT_SECONDS = 10;

  /**
   * The time for all images of a delivery. BirchSeek waits 30 seconds.
   */
  private const TOTAL_SECONDS = 20;

  /**
   * When to stop, set by the first download.
   */
  private ?int $deadline = NULL;

  public function __construct(
    private readonly ClientInterface $httpClient,
    private readonly EntityTypeManagerInterface $entityTypeManager,
    private readonly FileRepositoryInterface $fileRepository,
    private readonly FileSystemInterface $fileSystem,
    private readonly FileUrlGeneratorInterface $fileUrlGenerator,
    private readonly TimeInterface $time,
    private readonly LoggerInterface $logger,
  ) {}

  /**
   * Copies an image, or finds the copy that an earlier delivery made.
   *
   * @param string $url
   *   The image URL.
   * @param string $sha256
   *   The hash of the file when it is known, or an empty string.
   *
   * @return \Drupal\birchseek\Media\Image|null
   *   NULL when the URL is not a BirchSeek image or the copy failed.
   */
  public function copy(string $url, string $sha256): ?Image {
    if (!self::isAllowed($url)) {
      return NULL;
    }
    try {
      return $this->find($sha256) ?? $this->store($this->download($url));
    }
    catch (\Throwable $e) {
      $this->logger->warning('Could not copy the image @url: @message', ['@url' => $url, '@message' => $e->getMessage()]);
      return NULL;
    }
  }

  /**
   * Tells if an image can be copied: over HTTPS from the BirchSeek host only.
   */
  public static function isAllowed(string $url): bool {
    $parts = parse_url($url);
    return is_array($parts)
      && ($parts['scheme'] ?? '') === 'https'
      && ($parts['host'] ?? '') === self::HOST
      && !isset($parts['port'])
      && !isset($parts['user']);
  }

  /**
   * Gives the media item for a copy. Makes it when there is none.
   */
  public function mediaId(Image $image, string $alt, string $media_type, int $author): int {
    $type = $this->entityTypeManager->getStorage('media_type')->load($media_type);
    $source_field = $type->getSource()->getSourceFieldDefinition($type)->getName();
    $storage = $this->entityTypeManager->getStorage('media');

    $ids = $storage->getQuery()
      ->accessCheck(FALSE)
      ->condition('bundle', $media_type)
      ->condition($source_field . '.target_id', $image->fileId)
      ->range(0, 1)
      ->execute();
    if ($ids) {
      return (int) reset($ids);
    }

    $media = $storage->create([
      'bundle' => $media_type,
      'name' => mb_substr($alt, 0, 255) ?: 'BirchSeek',
      'uid' => $author,
      $source_field => ['target_id' => $image->fileId, 'alt' => $alt],
    ]);
    $media->save();
    return (int) $media->id();
  }

  /**
   * Finds a copy by the hash of the file.
   */
  private function find(string $sha256): ?Image {
    if ($sha256 === '') {
      return NULL;
    }
    $uris = array_map(fn (string $extension) => self::FOLDER . "/$sha256.$extension", array_values(self::EXTENSIONS));
    $files = $this->entityTypeManager->getStorage('file')->loadByProperties(['uri' => $uris]);
    $file = reset($files);
    return $file instanceof FileInterface && file_exists($file->getFileUri()) ? $this->image($file) : NULL;
  }

  /**
   * Gets the file.
   */
  private function download(string $url): string {
    $this->deadline ??= $this->time->getCurrentTime() + self::TOTAL_SECONDS;
    if ($this->time->getCurrentTime() > $this->deadline) {
      throw new \RuntimeException('No time left for this delivery.');
    }

    $response = $this->httpClient->request('GET', $url, [
      RequestOptions::ALLOW_REDIRECTS => FALSE,
      RequestOptions::TIMEOUT => self::TIMEOUT_SECONDS,
      RequestOptions::HEADERS => ['Accept' => implode(', ', array_keys(self::EXTENSIONS))],
      RequestOptions::PROGRESS => function (int $total, int $received): void {
        if ($received > self::MAX_BYTES) {
          throw new \RuntimeException('The file is too large.');
        }
      },
    ]);
    if ($response->getStatusCode() !== 200) {
      throw new \RuntimeException('HTTP status ' . $response->getStatusCode());
    }
    return (string) $response->getBody();
  }

  /**
   * Saves a file under the name of its hash.
   */
  private function store(string $bytes): Image {
    // PHP gives a notice for a file that is not an image.
    $info = @getimagesizefromstring($bytes);
    $extension = self::EXTENSIONS[$info ? $info['mime'] : ''] ?? throw new \RuntimeException('The file is not an allowed image type.');
    $sha256 = hash('sha256', $bytes);
    if ($image = $this->find($sha256)) {
      return $image;
    }

    $folder = self::FOLDER;
    $this->fileSystem->prepareDirectory($folder, FileSystemInterface::CREATE_DIRECTORY | FileSystemInterface::MODIFY_PERMISSIONS);
    return $this->image($this->fileRepository->writeData($bytes, "$folder/$sha256.$extension", FileExists::Replace));
  }

  /**
   * Describes a file.
   */
  private function image(FileInterface $file): Image {
    [$width, $height] = getimagesize($file->getFileUri()) ?: [0, 0];
    return new Image(
      (int) $file->id(),
      $file->uuid(),
      $this->fileUrlGenerator->generateString($file->getFileUri()),
      $this->fileUrlGenerator->generateAbsoluteString($file->getFileUri()),
      $width,
      $height,
    );
  }

}
