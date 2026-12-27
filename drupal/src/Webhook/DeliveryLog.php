<?php

declare(strict_types=1);

namespace Drupal\birchseek\Webhook;

use Drupal\Component\Datetime\TimeInterface;
use Drupal\Core\KeyValueStore\KeyValueFactoryInterface;
use Drupal\Core\KeyValueStore\KeyValueStoreInterface;

/**
 * The last 100 deliveries.
 *
 * They answer a repeated delivery with the same result, and the settings page
 * shows the last one.
 */
final class DeliveryLog {

  private const KEEP = 100;

  /**
   * The store. Its one key, "log", has the newest delivery first.
   */
  private readonly KeyValueStoreInterface $store;

  public function __construct(
    KeyValueFactoryInterface $keyValue,
    private readonly TimeInterface $time,
  ) {
    $this->store = $keyValue->get('birchseek.deliveries');
  }

  /**
   * Gives the result of a delivery that was already saved, or NULL.
   */
  public function findResult(string $delivery_id): ?array {
    foreach ($this->all() as $delivery) {
      if ($delivery['id'] === $delivery_id && $delivery_id !== '' && $delivery['error'] === NULL) {
        return $delivery['result'];
      }
    }
    return NULL;
  }

  /**
   * Adds a delivery that was saved.
   */
  public function addSuccess(string $delivery_id, string $title, array $result): void {
    $this->add(['id' => $delivery_id, 'title' => $title, 'result' => $result, 'error' => NULL]);
  }

  /**
   * Adds a delivery that failed.
   */
  public function addFailure(string $delivery_id, string $title, string $error): void {
    $this->add(['id' => $delivery_id, 'title' => $title, 'result' => NULL, 'error' => $error]);
  }

  /**
   * The last delivery, with the keys id, time, title, result and error.
   */
  public function latest(): ?array {
    return $this->all()[0] ?? NULL;
  }

  /**
   * All deliveries, the newest first.
   */
  private function all(): array {
    return $this->store->get('log', []);
  }

  /**
   * Adds a delivery and drops the ones that are too old.
   */
  private function add(array $delivery): void {
    $delivery['time'] = $this->time->getCurrentTime();
    $this->store->set('log', array_slice([$delivery, ...$this->all()], 0, self::KEEP));
  }

}
