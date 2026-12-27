<?php

declare(strict_types=1);

namespace Drupal\birchseek\Webhook;

/**
 * The answer to a request: an HTTP status and a JSON body.
 */
final class Answer {

  private function __construct(
    public readonly int $status,
    public readonly array $body,
  ) {}

  /**
   * A request that was accepted.
   */
  public static function ok(array $body): self {
    return new self(200, ['ok' => TRUE] + $body);
  }

  /**
   * A request that was refused or failed.
   */
  public static function error(int $status, string $message): self {
    return new self($status, ['ok' => FALSE, 'error' => $message]);
  }

}
