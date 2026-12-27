<?php

declare(strict_types=1);

namespace Drupal\birchseek\Webhook;

/**
 * The body is signed but is not an article. The message is safe to send back.
 */
final class InvalidPayloadException extends \DomainException {}
