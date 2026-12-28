<?php

declare(strict_types=1);

namespace Drupal\Tests\birchseek\Kernel;

use Drupal\birchseek\Controller\DeliveryController;
use Drupal\Core\Form\FormState;
use Drupal\birchseek\Form\SettingsForm;
use Drupal\field\Entity\FieldConfig;
use Drupal\field\Entity\FieldStorageConfig;
use Drupal\file\FileInterface;
use Drupal\filter\Entity\FilterFormat;
use Drupal\KernelTests\KernelTestBase;
use Drupal\node\Entity\Node;
use Drupal\node\Entity\NodeType;
use Drupal\node\NodeInterface;
use Drupal\taxonomy\Entity\Vocabulary;
use Drupal\Tests\user\Traits\UserCreationTrait;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use Symfony\Component\HttpFoundation\Request;

/**
 * Tests what a delivery writes.
 *
 * @group birchseek
 */
#[Group('birchseek')]
#[RunTestsInSeparateProcesses]
final class DeliveryTest extends KernelTestBase {

  use UserCreationTrait;

  private const SECRET = 'whsec_test';

  private const ID = '0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f';

  /**
   * A GIF of one pixel.
   */
  // cspell:disable-next-line
  private const GIF = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  /**
   * {@inheritdoc}
   */
  protected static $modules = [
    'birchseek',
    'field',
    'file',
    'filter',
    'image',
    'node',
    'path',
    'path_alias',
    'system',
    'taxonomy',
    'text',
    'user',
  ];

  /**
   * The answers for the image requests.
   */
  private MockHandler $imageServer;

  /**
   * {@inheritdoc}
   */
  protected function setUp(): void {
    parent::setUp();
    foreach (['user', 'node', 'file', 'taxonomy_term', 'path_alias'] as $entity_type) {
      $this->installEntitySchema($entity_type);
    }
    $this->installSchema('node', ['node_access']);
    $this->installSchema('file', ['file_usage']);
    $this->installConfig(['system', 'filter', 'node', 'birchseek']);

    $author = $this->createUser();
    NodeType::create(['type' => 'article', 'name' => 'Article'])->save();
    Vocabulary::create(['vid' => 'tags', 'name' => 'Tags'])->save();
    FilterFormat::create(['format' => 'full_html', 'name' => 'Full HTML'])->save();
    $this->addField('field_text', 'text_long');
    $this->addField('field_summary', 'string_long');
    $this->addField('field_image', 'image');
    $this->addField('field_tags', 'entity_reference', ['target_type' => 'taxonomy_term'], ['handler_settings' => ['target_bundles' => ['tags' => 'tags']]]);

    $this->config('birchseek.settings')
      ->set('content_type', 'article')
      ->set('author', (int) $author->id())
      ->set('text_format', 'full_html')
      ->set('fields', [
        'body' => 'field_text',
        'summary' => 'field_summary',
        'image' => 'field_image',
        'tags' => 'field_tags',
        'metatag' => '',
      ])
      ->save();
    $this->container->get('state')->set('birchseek.secret', self::SECRET);

    $this->imageServer = new MockHandler();
    $this->container->set('http_client', new Client(['handler' => HandlerStack::create($this->imageServer)]));
  }

  /**
   * Tests requests that write nothing.
   */
  public function testRefusedAndTestRequests(): void {
    $this->assertSame(401, $this->send($this->payload(), secret: 'whsec_wrong')[0]);
    $this->assertSame(400, $this->send('text')[0]);
    $this->assertSame(400, $this->send(['event' => 'article.published'])[0]);
    $this->assertSame([200, ['ok' => TRUE, 'receiver' => 'drupal/1.0.1']], $this->send(['event' => 'ping']));
    $this->assertSame([200, ['ok' => TRUE, 'test' => TRUE]], $this->send(['test' => TRUE] + $this->payload()));

    $this->container->get('state')->delete('birchseek.secret');
    $this->assertSame(401, $this->send($this->payload(), secret: '')[0]);
    $this->assertSame([], Node::loadMultiple());
  }

  /**
   * Tests a new article.
   */
  public function testNewArticle(): void {
    $gif = base64_decode(self::GIF);
    $this->imageServer->append(new Response(200, ['Content-Type' => 'image/gif'], $gif));

    [$status, $answer] = $this->send($this->payload());
    $this->assertSame(200, $status);
    $this->assertSame('draft', $answer['status']);
    $this->assertStringStartsWith('https://', $answer['url']);
    $this->assertStringEndsWith('/blog/a-title', $answer['url']);

    $node = $this->node();
    $file = 'public://birchseek/' . hash('sha256', $gif) . '.gif';
    $this->assertSame($answer['id'], $node->id());
    $this->assertFalse($node->isPublished());
    $this->assertSame('A title', $node->getTitle());
    $this->assertSame('A summary.', $node->get('field_summary')->value);
    $this->assertSame('full_html', $node->get('field_text')->format);
    $this->assertStringContainsString(basename($file), $node->get('field_text')->value);
    $this->assertStringNotContainsString('<script', $node->get('field_text')->value);
    $image = $node->get('field_image')->entity;
    $this->assertInstanceOf(FileInterface::class, $image);
    $this->assertSame($file, $image->getFileUri());
    $this->assertSame('Alt text', $node->get('field_image')->alt);
    $this->assertSame(['one', 'two'], array_map(fn ($term) => $term->label(), $node->get('field_tags')->referencedEntities()));
    $this->assertCount(0, $this->imageServer);
  }

  /**
   * Tests that an update keeps what a person set.
   */
  public function testUpdate(): void {
    $this->send($this->payload());
    $node = $this->node();
    $node->setPublished()->setOwnerId(0)->set('path', ['alias' => '/my-address'])->set('field_tags', [])->save();

    $payload = $this->payload();
    $payload['article']['title'] = 'New title';
    [, $answer] = $this->send($payload);

    $node = $this->node();
    $this->assertCount(1, Node::loadMultiple());
    $this->assertSame('New title', $node->getTitle());
    $this->assertSame('published', $answer['status']);
    $this->assertStringEndsWith('/my-address', $answer['url']);
    $this->assertSame(0, (int) $node->getOwnerId());
    $this->assertTrue($node->get('field_tags')->isEmpty());
  }

  /**
   * Tests a repeated delivery, a deleted node and a taken alias.
   */
  public function testRepeatDeleteAndAlias(): void {
    $payload = $this->payload();
    $first = $this->send($payload, delivery: 'a');
    $payload['article']['title'] = 'Not saved';
    $this->assertSame($first, $this->send($payload, delivery: 'a'));
    $this->assertSame('A title', $this->node()->getTitle());

    $this->node()->delete();
    $this->assertNull($this->container->get('keyvalue')->get('birchseek.pages')->get(self::ID));
    [, $again] = $this->send($this->payload(), delivery: 'b');
    $this->assertNotSame($first[1]['id'], $again['id']);

    $payload['article']['id'] = '0197f9c8-1a2b-7d4e-8f3c-000000000000';
    $this->assertStringEndsWith('/blog/a-title-2', $this->send($payload, delivery: 'c')[1]['url']);
  }

  /**
   * Tests that a failed copy keeps the BirchSeek URL.
   */
  public function testFailedImage(): void {
    $this->imageServer->append(new Response(302, ['Location' => 'https://example.com/']), new Response(200, [], 'no image'));
    $this->assertSame(200, $this->send($this->payload())[0]);
    $this->assertStringContainsString('src="https://api.birchseek.com/m/a.gif"', $this->node()->get('field_text')->value);
    $this->assertTrue($this->node()->get('field_image')->isEmpty());
  }

  /**
   * Tests settings that do not fit the site, and the settings page.
   */
  public function testSettings(): void {
    $form_state = new FormState();
    $form = $this->container->get('form_builder')->buildForm(SettingsForm::class, $form_state);
    $this->assertSame(['field_text' => 'field_text'], array_slice($form['content']['fields']['body']['#options'], 1));
    $this->assertStringNotContainsString(self::SECRET, (string) $this->container->get('renderer')->renderInIsolation($form));

    NodeType::load('article')->delete();
    [$status, $answer] = $this->send($this->payload());
    $this->assertSame(500, $status);
    $this->assertStringContainsString('content type', $answer['error']);
  }

  /**
   * Sends a body to the endpoint.
   *
   * @return array{int, array}
   *   The status and the answer.
   */
  private function send(array|string $payload, string $secret = self::SECRET, string $delivery = ''): array {
    $body = is_string($payload) ? $payload : json_encode($payload);
    $time = $this->container->get('datetime.time')->getCurrentTime();
    $request = Request::create('/birchseek/deliver', 'POST', content: $body);
    $request->headers->set('X-BirchSeek-Signature', "t=$time,v1=" . hash_hmac('sha256', "$time.$body", $secret));
    $request->headers->set('X-BirchSeek-Delivery-Id', $delivery);

    $response = DeliveryController::create($this->container)->deliver($request);
    return [$response->getStatusCode(), json_decode($response->getContent(), TRUE)];
  }

  /**
   * An article with the same image in the text and as the featured image.
   */
  private function payload(): array {
    $url = 'https://api.birchseek.com/m/a.gif';
    return [
      'event' => 'article.published',
      'article' => [
        'id' => self::ID,
        'title' => 'A title',
        'slug' => 'a-title',
        'excerpt' => 'A summary.',
        'html' => "<p>Text.<script>x()</script></p><p><img src=\"$url\" alt=\"Alt text\" /></p>",
        'tags' => ['one', 'two'],
        'meta' => ['title' => 'SEO title', 'description' => 'Description'],
        'featured_image' => [
          'url' => $url,
          'alt' => 'Alt text',
          'sha256' => hash('sha256', base64_decode(self::GIF)),
        ],
        'schema' => ['@context' => 'https://schema.org'],
      ],
    ];
  }

  /**
   * The saved node.
   */
  private function node(): NodeInterface {
    $storage = $this->container->get('entity_type.manager')->getStorage('node');
    $storage->resetCache();
    return current($storage->loadByProperties(['uuid' => self::ID]));
  }

  /**
   * Adds a field to the content type.
   */
  private function addField(string $name, string $type, array $storage_settings = [], array $settings = []): void {
    $storage = FieldStorageConfig::create([
      'entity_type' => 'node',
      'field_name' => $name,
      'type' => $type,
      'settings' => $storage_settings,
      'cardinality' => -1,
    ]);
    $storage->save();
    FieldConfig::create(['field_storage' => $storage, 'bundle' => 'article', 'settings' => $settings])->save();
  }

}
