<?php

declare(strict_types=1);

namespace Drupal\birchseek\Webhook;

/**
 * Checks the X-BirchSeek-Signature header.
 */
final class Signature {

  private const TOLERANCE_SECONDS = 300;

  /**
   * Checks a header against HMAC-SHA256(secret, "{t}." + body).
   *
   * @param string $header
   *   The header, "t=<unix seconds>,v1=<hex>".
   * @param string $body
   *   The raw request body.
   * @param string $secret
   *   The signing secret, with its "whsec_" prefix.
   * @param int $now
   *   The current time.
   *
   * @return bool
   *   TRUE when a signature is correct and not older than five minutes.
   */
  public static function isValid(string $header, string $body, string $secret, int $now): bool {
    $time = '';
    $signatures = [];
    foreach (explode(',', $header) as $part) {
      [$key, $value] = explode('=', trim($part), 2) + [1 => ''];
      if ($key === 't') {
        $time = $value;
      }
      elseif ($key === 'v1') {
        $signatures[] = $value;
      }
    }

    if ($secret === '' || !ctype_digit($time) || abs($now - (int) $time) > self::TOLERANCE_SECONDS) {
      return FALSE;
    }

    $expected = hash_hmac('sha256', $time . '.' . $body, $secret);
    foreach ($signatures as $signature) {
      if (hash_equals($expected, $signature)) {
        return TRUE;
      }
    }
    return FALSE;
  }

}
