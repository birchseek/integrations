<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Webhook;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

final class Signature
{
    private const TOLERANCE_SECONDS = 300;

    /**
     * Checks a "t=<unix seconds>,v1=<hex>" header against HMAC-SHA256(secret, "{t}." + body).
     */
    public static function isValid(string $header, string $body, string $secret, int $now): bool
    {
        $time       = '';
        $signatures = [];

        foreach (explode(',', $header) as $part) {
            [$key, $value] = explode('=', trim($part), 2) + [1 => ''];

            if ($key === 't') {
                $time = $value;
            } elseif ($key === 'v1') {
                $signatures[] = $value;
            }
        }

        if ($secret === '' || !ctype_digit($time) || abs($now - (int) $time) > self::TOLERANCE_SECONDS) {
            return false;
        }

        $expected = hash_hmac('sha256', $time . '.' . $body, $secret);

        foreach ($signatures as $signature) {
            if (hash_equals($expected, $signature)) {
                return true;
            }
        }

        return false;
    }
}
