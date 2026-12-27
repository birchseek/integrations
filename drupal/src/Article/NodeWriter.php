<?php

declare(strict_types=1);

namespace Drupal\birchseek\Article;

use Drupal\birchseek\Media\Image;
use Drupal\birchseek\Media\ImageLibrary;
use Drupal\Component\Datetime\TimeInterface;
use Drupal\Core\Config\Config;
use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Config\ImmutableConfig;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Extension\ModuleHandlerInterface;
use Drupal\Core\Field\FieldDefinitionInterface;
use Drupal\Core\Language\LanguageManagerInterface;
use Drupal\content_moderation\ModerationInformationInterface;
use Drupal\node\NodeInterface;

/**
 * Creates and updates the node of an article.
 *
 * The UUID of the node is the ID of the article. So each article has one node,
 * and a node that a person made is never changed.
 */
final class NodeWriter {

  public function __construct(
    private readonly ConfigFactoryInterface $configFactory,
    private readonly EntityTypeManagerInterface $entityTypeManager,
    private readonly LanguageManagerInterface $languageManager,
    private readonly ModuleHandlerInterface $moduleHandler,
    private readonly TimeInterface $time,
    private readonly FieldOptions $fieldOptions,
    private readonly ImageLibrary $images,
    private readonly TermFinder $terms,
    private readonly PageData $pageData,
    private readonly ?ModerationInformationInterface $moderation = NULL,
  ) {}

  /**
   * Checks that the settings fit the site.
   *
   * @throws \Drupal\birchseek\Article\SetupException
   */
  public function checkSettings(): void {
    $settings = $this->settings();
    $content_type = $settings->get('content_type');
    if (!$content_type || !$this->entityTypeManager->getStorage('node_type')->load($content_type)) {
      throw new SetupException('Select a content type in the BirchSeek settings.');
    }
    if (!$this->fieldOptions->field($content_type, $settings->get('fields.body'))) {
      throw new SetupException('Select a text field in the BirchSeek settings.');
    }
    if (!$this->entityTypeManager->getStorage('filter_format')->load($settings->get('text_format'))) {
      throw new SetupException('Select a text format in the BirchSeek settings.');
    }
    if (!$this->entityTypeManager->getStorage('user')->load($settings->get('author'))) {
      throw new SetupException('Select an author in the BirchSeek settings.');
    }
  }

  /**
   * Saves an article.
   *
   * @return array{id: string, status: string, url: string}
   *   The node ID, "draft" or "published", and the public address.
   */
  public function write(Article $article): array {
    $this->checkSettings();

    $nodes = $this->entityTypeManager->getStorage('node')->loadByProperties(['uuid' => $article->id]);
    $node = reset($nodes) ?: $this->create($article);
    $this->setContent($node, $article);

    $node->setNewRevision();
    $node->setRevisionUserId($this->settings()->get('author'));
    $node->setRevisionCreationTime($this->time->getCurrentTime());
    $node->setRevisionLogMessage('Received from BirchSeek.');

    // Before the node, because saving the node clears the cached page.
    $this->pageData->save($article);
    $node->save();

    return [
      'id' => (string) $node->id(),
      'status' => $node->isPublished() ? 'published' : 'draft',
      'url' => $node->toUrl('canonical', ['absolute' => TRUE, 'https' => TRUE])->toString(TRUE)->getGeneratedUrl(),
    ];
  }

  /**
   * Makes a node with the values that an update does not change.
   */
  private function create(Article $article): NodeInterface {
    $settings = $this->settings();
    $now = $this->time->getCurrentTime();
    $node = $this->entityTypeManager->getStorage('node')->create([
      'uuid' => $article->id,
      'type' => $settings->get('content_type'),
      'uid' => $settings->get('author'),
      'langcode' => $this->langcode($article->locale),
      'created' => min($article->publishedAt ?? $now, $now),
    ]);

    if ($this->moderation?->isModeratedEntity($node)) {
      $node->set('moderation_state', $settings->get('published') ? 'published' : 'draft');
    }
    else {
      $node->set('status', $settings->get('published'));
    }

    if ($settings->get('alias') && $node->hasField('path')) {
      $path = ['alias' => $this->freeAlias($article->slug)];
      if ($this->moduleHandler->moduleExists('pathauto')) {
        // Without this, Pathauto replaces the alias with its own pattern.
        $path['pathauto'] = 0;
      }
      $node->set('path', $path);
    }

    $tags = $this->mappedField('tags');
    if ($tags && $article->tags) {
      $node->set($tags->getName(), $this->terms->findOrCreate($article->tags, $this->fieldOptions->vocabulary($tags)));
    }
    return $node;
  }

  /**
   * Sets what each delivery replaces.
   */
  private function setContent(NodeInterface $node, Article $article): void {
    $copy = fn (string $url): ?Image => $this->images->copy($url, $article->imageHashes[$url] ?? '');
    $format = $this->settings()->get('text_format');
    $body = $this->mappedField('body');
    $summary = $this->mappedField('summary');

    $node->setTitle(mb_substr($article->title, 0, 255));
    $node->set($body->getName(), [
      'value' => ArticleBody::prepare($article->html, $copy),
      'format' => $format,
    ] + ($summary?->getName() === $body->getName() ? ['summary' => $article->summary] : []));
    if ($summary && $summary->getName() !== $body->getName()) {
      $node->set($summary->getName(), $this->summaryValue($summary, $article->summary, $format));
    }

    $image = $article->imageUrl === '' ? NULL : $copy($article->imageUrl);
    $image_field = $this->mappedField('image');
    if ($image && $image_field) {
      $media_type = $this->fieldOptions->imageMediaType($image_field);
      $node->set($image_field->getName(), $media_type
        ? $this->images->mediaId($image, $article->imageAlt, $media_type, $this->settings()->get('author'))
        : ['target_id' => $image->fileId, 'alt' => mb_substr($article->imageAlt, 0, 512)]);
    }

    $metatag = $this->mappedField('metatag');
    if ($metatag) {
      $saved = $node->get($metatag->getName())->value;
      $node->set($metatag->getName(), json_encode($this->metaTags($article, $image) + ($saved ? metatag_data_decode($saved) : [])));
    }
  }

  /**
   * The value for a summary field: plain, or formatted.
   */
  private function summaryValue(FieldDefinitionInterface $field, string $summary, string $format): string|array {
    if (str_starts_with($field->getType(), 'text')) {
      return ['value' => '<p>' . htmlspecialchars($summary) . '</p>', 'format' => $format];
    }
    return mb_substr($summary, 0, $field->getSetting('max_length') ?: NULL);
  }

  /**
   * The meta tags, by the name that the Metatag module uses.
   */
  private function metaTags(Article $article, ?Image $image): array {
    return array_filter([
      'title' => $article->seoTitle,
      'description' => $article->description,
      'og_title' => $article->seoTitle,
      'og_description' => $article->description,
      'og_image' => $image ? $image->url : $article->imageUrl,
      'og_image_alt' => $article->imageAlt,
    ]);
  }

  /**
   * The field that takes a part of the article, or NULL.
   */
  private function mappedField(string $part): ?FieldDefinitionInterface {
    $settings = $this->settings();
    return $this->fieldOptions->field($settings->get('content_type'), (string) $settings->get("fields.$part"));
  }

  /**
   * An alias from the pattern that no other page has.
   */
  private function freeAlias(string $slug): string {
    $alias = '/' . trim(str_replace('{slug}', $slug, $this->settings()->get('alias')), '/');
    $storage = $this->entityTypeManager->getStorage('path_alias');
    $free = $alias;
    for ($number = 2; $storage->loadByProperties(['alias' => $free]); $number++) {
      $free = "$alias-$number";
    }
    return $free;
  }

  /**
   * The language of the site for a locale such as "pt-BR".
   */
  private function langcode(string $locale): string {
    $locale = strtolower($locale);
    foreach ([$locale, strtok($locale, '-')] as $langcode) {
      if ($langcode && $this->languageManager->getLanguage($langcode)) {
        return $langcode;
      }
    }
    return $this->languageManager->getDefaultLanguage()->getId();
  }

  /**
   * The settings of the module.
   */
  private function settings(): ImmutableConfig|Config {
    return $this->configFactory->get('birchseek.settings');
  }

}
