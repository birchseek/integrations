<?php

declare(strict_types=1);

namespace Drupal\birchseek\Controller;

use Drupal\birchseek\Webhook\Receiver;
use Drupal\Core\DependencyInjection\AutowireTrait;
use Drupal\Core\DependencyInjection\ContainerInjectionInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;

/**
 * The endpoint that BirchSeek posts to.
 */
final class DeliveryController implements ContainerInjectionInterface {

  use AutowireTrait;

  public function __construct(private readonly Receiver $receiver) {}

  /**
   * Receives one event.
   */
  public function deliver(Request $request): JsonResponse {
    $answer = $this->receiver->receive(
      (string) $request->headers->get('X-BirchSeek-Signature'),
      (string) $request->headers->get('X-BirchSeek-Delivery-Id'),
      $request->getContent(),
    );
    return new JsonResponse($answer->body, $answer->status);
  }

}
