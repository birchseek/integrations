<?php

declare(strict_types=1);

namespace Drupal\birchseek\Form;

use Drupal\birchseek\Article\FieldOptions;
use Drupal\birchseek\Webhook\DeliveryLog;
use Drupal\Core\Datetime\DateFormatterInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Form\ConfigFormBase;
use Drupal\Core\Form\FormStateInterface;
use Drupal\Core\State\StateInterface;
use Drupal\Core\Url;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Connects the site to BirchSeek and selects where articles go.
 */
final class SettingsForm extends ConfigFormBase {

  /**
   * The state, which has the signing secret.
   */
  protected StateInterface $state;

  /**
   * The entity type manager.
   */
  protected EntityTypeManagerInterface $entityTypeManager;

  /**
   * The date formatter.
   */
  protected DateFormatterInterface $dateFormatter;

  /**
   * The fields for each part of an article.
   */
  protected FieldOptions $fieldOptions;

  /**
   * The last deliveries.
   */
  protected DeliveryLog $deliveryLog;

  /**
   * {@inheritdoc}
   */
  public static function create(ContainerInterface $container): static {
    $form = parent::create($container);
    $form->state = $container->get('state');
    $form->entityTypeManager = $container->get('entity_type.manager');
    $form->dateFormatter = $container->get('date.formatter');
    $form->fieldOptions = $container->get(FieldOptions::class);
    $form->deliveryLog = $container->get(DeliveryLog::class);
    return $form;
  }

  /**
   * {@inheritdoc}
   */
  public function getFormId(): string {
    return 'birchseek_settings';
  }

  /**
   * {@inheritdoc}
   */
  protected function getEditableConfigNames(): array {
    return ['birchseek.settings'];
  }

  /**
   * {@inheritdoc}
   */
  public function buildForm(array $form, FormStateInterface $form_state): array {
    $form['connection'] = [
      '#type' => 'details',
      '#title' => $this->t('Connection'),
      '#open' => TRUE,
      'steps' => [
        '#theme' => 'item_list',
        '#list_type' => 'ol',
        '#items' => [
          $this->t('In BirchSeek, add a Webhook connector with the endpoint URL below.'),
          $this->t('Paste its signing secret here, select the content type and fields, and save.'),
          $this->t('In BirchSeek, click <strong>Send a test</strong>.'),
        ],
      ],
      'endpoint' => [
        '#type' => 'textfield',
        '#title' => $this->t('Endpoint URL'),
        // BirchSeek posts over https only.
        '#value' => Url::fromRoute('birchseek.deliver', [], ['absolute' => TRUE, 'https' => TRUE])->toString(),
        '#attributes' => ['readonly' => 'readonly', 'data-birchseek-endpoint' => ''],
        '#attached' => ['library' => ['birchseek/copy']],
      ],
      'secret' => [
        '#type' => 'password',
        '#title' => $this->t('Signing secret'),
        '#description' => $this->state->get('birchseek.secret')
          ? $this->t('A secret is saved. Type a new one to replace it.')
          : $this->t('BirchSeek shows the secret one time, when you make the Webhook connector.'),
        '#attributes' => ['autocomplete' => 'new-password'],
      ],
      'delivery' => [
        '#type' => 'item',
        '#title' => $this->t('Last delivery'),
        '#plain_text' => $this->lastDelivery(),
      ],
    ];

    $form['content'] = [
      '#type' => 'details',
      '#title' => $this->t('New content'),
      '#open' => TRUE,
    ];
    $form['content']['published'] = [
      '#type' => 'radios',
      '#title' => $this->t('Status'),
      '#options' => [0 => $this->t('Unpublished'), 1 => $this->t('Published')],
      '#default_value' => (int) $this->setting('published'),
      '#description' => $this->t('For new content only. An update keeps the status that you set.'),
    ];
    $form['content']['author'] = [
      '#type' => 'entity_autocomplete',
      '#title' => $this->t('Author'),
      '#target_type' => 'user',
      '#selection_settings' => ['include_anonymous' => FALSE],
      '#default_value' => $this->entityTypeManager->getStorage('user')->load($this->setting('author')),
      '#required' => TRUE,
    ];
    $form['content']['alias'] = [
      '#type' => 'textfield',
      '#title' => $this->t('URL alias'),
      '#default_value' => $this->setting('alias'),
      '#description' => $this->t('BirchSeek puts the address of the article in place of {slug}. Leave this empty to use Pathauto or no alias.'),
    ];
    $form['content']['content_type'] = [
      '#type' => 'select',
      '#title' => $this->t('Content type'),
      '#options' => $this->labels('node_type'),
      '#default_value' => $this->setting('content_type'),
      '#required' => TRUE,
      '#ajax' => [
        'callback' => '::fieldsElement',
        'wrapper' => 'birchseek-fields',
      ],
    ];
    $form['content']['fields'] = $this->fieldsForm((string) ($form_state->getValue('content_type') ?? $this->setting('content_type')));

    return parent::buildForm($form, $form_state);
  }

  /**
   * AJAX callback: the fields of the selected content type.
   */
  public function fieldsElement(array $form): array {
    return $form['content']['fields'];
  }

  /**
   * {@inheritdoc}
   */
  public function validateForm(array &$form, FormStateInterface $form_state): void {
    $alias = $form_state->getValue('alias');
    if ($alias !== '' && (!str_starts_with($alias, '/') || !str_contains($alias, '{slug}'))) {
      $form_state->setErrorByName('alias', $this->t('The URL alias must start with / and contain {slug}.'));
    }
    parent::validateForm($form, $form_state);
  }

  /**
   * {@inheritdoc}
   */
  public function submitForm(array &$form, FormStateInterface $form_state): void {
    $secret = trim($form_state->getValue('secret'));
    if ($secret !== '') {
      $this->state->set('birchseek.secret', $secret);
    }

    $this->config('birchseek.settings')
      ->set('content_type', $form_state->getValue('content_type'))
      ->set('published', (bool) $form_state->getValue('published'))
      ->set('author', (int) $form_state->getValue('author'))
      ->set('alias', $form_state->getValue('alias'))
      ->set('text_format', $form_state->getValue('text_format'))
      ->set('fields', array_map('strval', $form_state->getValue('fields')))
      ->save();
    parent::submitForm($form, $form_state);
  }

  /**
   * The selects for the fields of a content type.
   */
  private function fieldsForm(string $content_type): array {
    $element = ['#type' => 'container', '#attributes' => ['id' => 'birchseek-fields']];
    if ($content_type === '') {
      return $element;
    }

    $options = $this->fieldOptions->forContentType($content_type);
    $selects = [
      'body' => [$this->t('Text'), $this->t('A formatted text field.')],
      'summary' => [$this->t('Summary'), $this->t('Select the text field again to use its own summary.')],
      'image' => [$this->t('Image'), $this->t('An image field, or a media field that takes images.')],
      'tags' => [$this->t('Tags'), $this->t('A field for taxonomy terms. A term that does not exist is made.')],
      'metatag' => [
        $this->t('Meta tags'),
        $this->t('A field of the Metatag module. Its other tags stay.'),
      ],
    ];
    foreach ($selects as $part => [$title, $description]) {
      $element[$part] = [
        '#type' => 'select',
        '#title' => $title,
        '#description' => $description,
        '#parents' => ['fields', $part],
        '#options' => $options[$part],
        '#empty_option' => $this->t('- None -'),
        '#empty_value' => '',
        '#default_value' => $this->defaultField($part, $options),
        '#required' => $part === 'body',
        '#access' => $part !== 'metatag' || $options['metatag'],
      ];
    }
    $element['text_format'] = [
      '#type' => 'select',
      '#title' => $this->t('Text format'),
      '#options' => $this->labels('filter_format'),
      '#default_value' => $this->setting('text_format') ?: 'full_html',
      '#description' => $this->t('Select one that keeps tables, images and YouTube videos, such as Full HTML.'),
      '#required' => TRUE,
    ];
    return $element;
  }

  /**
   * The saved field, or the only field that fits.
   */
  private function defaultField(string $part, array $options): string {
    $saved = (string) $this->setting("fields.$part");
    if (isset($options[$part][$saved])) {
      return $saved;
    }
    if ($this->setting('content_type')) {
      return '';
    }
    return (string) array_key_first($options[$part === 'summary' ? 'body' : $part]);
  }

  /**
   * The labels of all entities of a configuration entity type.
   */
  private function labels(string $entity_type): array {
    $entities = $this->entityTypeManager->getStorage($entity_type)->loadByProperties(['status' => TRUE]);
    return array_map(fn ($entity) => $entity->label(), $entities);
  }

  /**
   * One line about the last delivery.
   */
  private function lastDelivery(): string {
    $delivery = $this->deliveryLog->latest();
    if (!$delivery) {
      return (string) $this->t('No article received yet.');
    }
    $values = [
      '@time' => $this->dateFormatter->format($delivery['time'], 'short'),
      '@title' => $delivery['title'],
    ];
    return (string) ($delivery['error'] === NULL
      ? $this->t('@time: @title. Saved as @status, node @id.', $values + [
        '@status' => $delivery['result']['status'],
        '@id' => $delivery['result']['id'],
      ])
      : $this->t('@time: @title. Failed: @error', $values + ['@error' => $delivery['error']]));
  }

  /**
   * One saved setting.
   */
  private function setting(string $key): mixed {
    return $this->config('birchseek.settings')->get($key);
  }

}
