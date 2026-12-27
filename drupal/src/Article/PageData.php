<?php

declare(strict_types=1);

namespace Drupal\birchseek\Article;

use Drupal\Core\KeyValueStore\KeyValueFactoryInterface;
use Drupal\Core\KeyValueStore\KeyValueStoreInterface;

/**
 * What the page of an article shows in its head and no field has a place for.
 *
 * The key is the UUID of the node, which is the ID of the BirchSeek article.
 */
final class PageData {

  /**
   * The store.
   */
  private readonly KeyValueStoreInterface $store;

  public function __construct(KeyValueFactoryInterface $keyValue) {
    $this->store = $keyValue->get('birchseek.pages');
  }

  /**
   * Saves the structured data, SEO title and description of an article.
   */
  public function save(Article $article): void {
    $this->store->set($article->id, [
      'json_ld' => $article->jsonLd,
      'title' => $article->seoTitle,
      'description' => $article->description,
    ]);
  }

  /**
   * The data of a node, or NULL when the node is not from BirchSeek.
   *
   * @return array{json_ld: ?string, title: string, description: string}|null
   *   The data.
   */
  public function get(string $uuid): ?array {
    return $this->store->get($uuid);
  }

  /**
   * Deletes the data of a node.
   */
  public function delete(string $uuid): void {
    $this->store->delete($uuid);
  }

}
