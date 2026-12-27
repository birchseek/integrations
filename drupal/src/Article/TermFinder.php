<?php

declare(strict_types=1);

namespace Drupal\birchseek\Article;

use Drupal\Core\Entity\EntityTypeManagerInterface;

/**
 * Finds taxonomy terms by name, and makes the ones that do not exist.
 */
final class TermFinder {

  public function __construct(private readonly EntityTypeManagerInterface $entityTypeManager) {}

  /**
   * Gives the term IDs for a list of names.
   *
   * @param string[] $names
   *   The names.
   * @param string $vocabulary
   *   The vocabulary for all of them.
   *
   * @return int[]
   *   The term IDs, each one once.
   */
  public function findOrCreate(array $names, string $vocabulary): array {
    return array_values(array_unique(array_map(fn (string $name) => $this->id(trim($name), $vocabulary), $names)));
  }

  /**
   * The ID of one term.
   */
  private function id(string $name, string $vocabulary): int {
    $storage = $this->entityTypeManager->getStorage('taxonomy_term');
    $name = mb_substr($name, 0, 255);
    $ids = $storage->getQuery()
      ->accessCheck(FALSE)
      ->condition('vid', $vocabulary)
      ->condition('name', $name)
      ->range(0, 1)
      ->execute();
    if ($ids) {
      return (int) reset($ids);
    }

    $term = $storage->create(['vid' => $vocabulary, 'name' => $name]);
    $term->save();
    return (int) $term->id();
  }

}
