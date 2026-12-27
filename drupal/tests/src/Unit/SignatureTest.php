<?php

declare(strict_types=1);

namespace Drupal\Tests\birchseek\Unit;

use Drupal\birchseek\Webhook\Signature;
use Drupal\Tests\UnitTestCase;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\Group;

/**
 * Tests the signature check.
 *
 * @group birchseek
 */
#[CoversClass(Signature::class)]
#[Group('birchseek')]
final class SignatureTest extends UnitTestCase {

  private const NOW = 1800000000;

  private const BODY = '{"event":"ping"}';

  private const SECRET = 'whsec_test';

  /**
   * Tests headers that are correct, old or broken.
   */
  public function testHeaders(): void {
    $valid = $this->sign(self::NOW);
    $cases = [
      ['t=' . self::NOW . ",v1=$valid", TRUE],
      ['t=' . self::NOW . ",v1=00,v1=$valid", TRUE],
      ['t=' . (self::NOW - 300) . ',v1=' . $this->sign(self::NOW - 300), TRUE],
      ['t=' . (self::NOW - 301) . ',v1=' . $this->sign(self::NOW - 301), FALSE],
      ['t=' . (self::NOW + 301) . ',v1=' . $this->sign(self::NOW + 301), FALSE],
      ['t=' . (self::NOW - 1) . ",v1=$valid", FALSE],
      ['t=' . self::NOW . ",v0=$valid", FALSE],
      ["v1=$valid", FALSE],
      ['t,v1', FALSE],
      ['', FALSE],
    ];
    foreach ($cases as [$header, $expected]) {
      $this->assertSame($expected, Signature::isValid($header, self::BODY, self::SECRET, self::NOW), $header);
    }
  }

  /**
   * Tests that the body and the secret are part of the check.
   */
  public function testBodyAndSecret(): void {
    $header = 't=' . self::NOW . ',v1=' . $this->sign(self::NOW);
    $this->assertFalse(Signature::isValid($header, self::BODY . ' ', self::SECRET, self::NOW));

    $unsigned = 't=' . self::NOW . ',v1=' . hash_hmac('sha256', self::NOW . '.' . self::BODY, '');
    $this->assertFalse(Signature::isValid($unsigned, self::BODY, '', self::NOW));
  }

  /**
   * Signs the body.
   */
  private function sign(int $time): string {
    return hash_hmac('sha256', $time . '.' . self::BODY, self::SECRET);
  }

}
