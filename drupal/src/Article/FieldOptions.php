<?php

declare(strict_types=1);

namespace Drupal\birchseek\Article;

use Drupal\Core\Entity\EntityFieldManagerInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Field\FieldDefinitionInterface;

/**
 * The fields of a content type that can take each part of an article.
 */
final class FieldOptions {

  private const BODY_TYPES = ['text_with_summary', 'text_long'];

  private const SUMMARY_TYPES = ['string', 'string_long', 'text', 'text_long'];

  public function __construct(
    private readonly EntityFieldManagerInterface $entityFieldManager,
    private readonly EntityTypeManagerInterface $entityTypeManager,
  ) {}

  /**
   * The fields for each part, by part and field name.
   *
   * @return array<string, array<string, string|\Stringable>>
   *   The field labels.
   */
  public function forContentType(string $content_type): array {
    $options = array_fill_keys(['body', 'summary', 'image', 'tags', 'metatag'], []);
    foreach ($this->fields($content_type) as $name => $field) {
      foreach (array_keys($options) as $part) {
        if ($this->fits($part, $field)) {
          $options[$part][$name] = $field->getLabel();
        }
      }
    }
    return $options;
  }

  /**
   * The definition of a field, or NULL when the content type has none.
   */
  public function field(string $content_type, string $name): ?FieldDefinitionInterface {
    return $this->fields($content_type)[$name] ?? NULL;
  }

  /**
   * The media type with an image source that a media field takes, or NULL.
   */
  public function imageMediaType(FieldDefinitionInterface $field): ?string {
    if ($field->getType() !== 'entity_reference' || $field->getSetting('target_type') !== 'media') {
      return NULL;
    }
    foreach ($this->bundles($field) as $bundle) {
      if ($this->entityTypeManager->getStorage('media_type')->load($bundle)?->getSource()->getPluginId() === 'image') {
        return $bundle;
      }
    }
    return NULL;
  }

  /**
   * The vocabulary for the new terms of a tags field, or NULL.
   */
  public function vocabulary(FieldDefinitionInterface $field): ?string {
    if ($field->getType() !== 'entity_reference' || $field->getSetting('target_type') !== 'taxonomy_term') {
      return NULL;
    }
    return ($field->getSetting('handler_settings')['auto_create_bundle'] ?? NULL) ?: ($this->bundles($field)[0] ?? NULL);
  }

  /**
   * Tells if a field can take a part of an article.
   */
  private function fits(string $part, FieldDefinitionInterface $field): bool {
    return match ($part) {
      'body' => in_array($field->getType(), self::BODY_TYPES, TRUE),
      // A field with its own summary can be both the text and the summary.
      'summary' => $field->getType() === 'text_with_summary' || in_array($field->getType(), self::SUMMARY_TYPES, TRUE),
      'image' => $field->getType() === 'image' || $this->imageMediaType($field) !== NULL,
      'tags' => $this->vocabulary($field) !== NULL,
      'metatag' => $field->getType() === 'metatag',
      default => FALSE,
    };
  }

  /**
   * The fields that a person added to a content type.
   *
   * @return \Drupal\Core\Field\FieldDefinitionInterface[]
   *   The definitions, by field name.
   */
  private function fields(string $content_type): array {
    return array_filter(
      $this->entityFieldManager->getFieldDefinitions('node', $content_type),
      fn (FieldDefinitionInterface $field) => !$field->getFieldStorageDefinition()->isBaseField(),
    );
  }

  /**
   * The bundles that a reference field takes. No setting means all of them.
   *
   * @return string[]
   *   The bundle names.
   */
  private function bundles(FieldDefinitionInterface $field): array {
    $bundles = $field->getSetting('handler_settings')['target_bundles'] ?? NULL;
    if ($bundles === NULL) {
      $bundle_type = $this->entityTypeManager->getDefinition($field->getSetting('target_type'))->getBundleEntityType();
      $bundles = array_keys($this->entityTypeManager->getStorage($bundle_type)->loadMultiple());
    }
    return array_values($bundles);
  }

}
