<?php

declare(strict_types=1);

namespace Drupal\birchseek\Hook;

use Drupal\birchseek\Article\PageData;
use Drupal\Component\Render\MarkupInterface;
use Drupal\Core\Cache\CacheableMetadata;
use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Extension\ModuleHandlerInterface;
use Drupal\Core\File\FileUrlGeneratorInterface;
use Drupal\Core\Hook\Attribute\Hook;
use Drupal\Core\Render\Markup;
use Drupal\Core\Routing\RouteMatchInterface;
use Drupal\Core\StringTranslation\StringTranslationTrait;
use Drupal\file\FileInterface;
use Drupal\media\MediaInterface;
use Drupal\node\NodeInterface;

/**
 * Hooks of the module: the head of article pages, cleanup and help.
 */
final class BirchseekHooks {

  use StringTranslationTrait;

  public function __construct(
    private readonly RouteMatchInterface $routeMatch,
    private readonly PageData $pageData,
    private readonly ConfigFactoryInterface $configFactory,
    private readonly ModuleHandlerInterface $moduleHandler,
    private readonly FileUrlGeneratorInterface $fileUrlGenerator,
  ) {}

  /**
   * Implements hook_help().
   */
  #[Hook('help')]
  public function help(string $route_name): string|MarkupInterface {
    if ($route_name !== 'help.page.birchseek') {
      return '';
    }
    return Markup::create('<p>' . $this->t('BirchSeek writes SEO articles and checks each claim against its source. This module receives each article and saves it as content. To connect the site, go to <em>Configuration > Web services > BirchSeek</em>. Article delivery needs a paid BirchSeek plan.') . '</p>');
  }

  /**
   * Implements hook_page_attachments().
   */
  #[Hook('page_attachments')]
  public function pageAttachments(array &$attachments): void {
    $node = $this->shownNode();
    $page = $node ? $this->pageData->get($node->uuid()) : NULL;
    if (!$page) {
      return;
    }

    if ($page['json_ld']) {
      $attachments['#attached']['html_head'][] = [
        [
          '#type' => 'html_tag',
          '#tag' => 'script',
          '#attributes' => ['type' => 'application/ld+json'],
          '#value' => Markup::create(str_replace('<', '\u003c', $page['json_ld'])),
        ],
        'birchseek_json_ld',
      ];
    }

    if (!$this->moduleHandler->moduleExists('metatag')) {
      $config = $this->configFactory->get('birchseek.settings');
      CacheableMetadata::createFromRenderArray($attachments)->addCacheableDependency($config)->applyTo($attachments);
      $this->attachMetaTags($attachments, $node, $page, (string) $config->get('fields.image'));
    }
  }

  /**
   * Implements hook_preprocess_html().
   */
  #[Hook('preprocess_html')]
  public function preprocessHtml(array &$variables): void {
    $node = $this->moduleHandler->moduleExists('metatag') ? NULL : $this->shownNode();
    $title = $node ? ($this->pageData->get($node->uuid())['title'] ?? '') : '';
    if ($title !== '') {
      $variables['head_title']['title'] = $title;
    }
  }

  /**
   * Implements hook_ENTITY_TYPE_delete() for node entities.
   */
  #[Hook('node_delete')]
  public function nodeDelete(NodeInterface $node): void {
    $this->pageData->delete($node->uuid());
  }

  /**
   * The node whose own page this is, or NULL.
   */
  private function shownNode(): ?NodeInterface {
    $node = $this->routeMatch->getRouteName() === 'entity.node.canonical' ? $this->routeMatch->getParameter('node') : NULL;
    return $node instanceof NodeInterface ? $node : NULL;
  }

  /**
   * Adds the description and the Open Graph tags.
   */
  private function attachMetaTags(array &$attachments, NodeInterface $node, array $page, string $image_field): void {
    $tags = [
      'name:description' => $page['description'],
      'property:og:type' => 'article',
      'property:og:title' => $page['title'] ?: $node->label(),
      'property:og:description' => $page['description'],
      'property:og:url' => $node->toUrl('canonical', ['absolute' => TRUE])->toString(),
      'property:og:image' => $this->imageUrl($node, $image_field),
    ];
    foreach (array_filter($tags) as $key => $content) {
      [$attribute, $name] = explode(':', $key, 2);
      $attachments['#attached']['html_head'][] = [
        ['#tag' => 'meta', '#attributes' => [$attribute => $name, 'content' => $content]],
        'birchseek_' . $name,
      ];
    }
  }

  /**
   * The address of the image in the image or media field of a node.
   */
  private function imageUrl(NodeInterface $node, string $field): ?string {
    $entity = $field !== '' && $node->hasField($field) ? $node->get($field)->entity : NULL;
    $uri = match (TRUE) {
      $entity instanceof FileInterface => $entity->getFileUri(),
      $entity instanceof MediaInterface => $entity->getSource()->getMetadata($entity, 'thumbnail_uri'),
      default => NULL,
    };
    return $uri ? $this->fileUrlGenerator->generateAbsoluteString($uri) : NULL;
  }

}
