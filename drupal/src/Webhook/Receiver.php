<?php

declare(strict_types=1);

namespace Drupal\birchseek\Webhook;

use Drupal\birchseek\Article\Article;
use Drupal\birchseek\Article\NodeWriter;
use Drupal\birchseek\Article\SetupException;
use Drupal\Component\Datetime\TimeInterface;
use Drupal\Core\Lock\LockBackendInterface;
use Drupal\Core\State\StateInterface;
use Drupal\Core\Utility\Error;
use Psr\Log\LoggerInterface;

/**
 * Checks a delivery and gives the answer for it.
 *
 * @see https://birchseek.com/docs/webhook/
 */
final class Receiver {

  private const NAME = 'drupal/1.0.0';

  /**
   * How long one delivery can hold the lock.
   */
  private const LOCK_SECONDS = 60;

  public function __construct(
    private readonly StateInterface $state,
    private readonly TimeInterface $time,
    private readonly LockBackendInterface $lock,
    private readonly NodeWriter $writer,
    private readonly DeliveryLog $log,
    private readonly LoggerInterface $logger,
  ) {}

  /**
   * Answers one POST request.
   */
  public function receive(string $signature, string $delivery_id, string $body): Answer {
    $secret = (string) $this->state->get('birchseek.secret');
    if (!Signature::isValid($signature, $body, $secret, $this->time->getCurrentTime())) {
      return Answer::error(401, 'The signature is not valid.');
    }

    $payload = json_decode($body, TRUE);
    if (!is_array($payload)) {
      return Answer::error(400, 'The body is not valid JSON.');
    }

    return match ($payload['event'] ?? NULL) {
      'ping' => Answer::ok(['receiver' => self::NAME]),
      'article.published' => $this->receiveArticle($payload, $delivery_id),
      default => Answer::error(400, 'The event is not known.'),
    };
  }

  /**
   * Saves an article, or only checks it when it is a test.
   */
  private function receiveArticle(array $payload, string $delivery_id): Answer {
    try {
      $article = Article::fromPayload($payload['article'] ?? NULL);
      if (($payload['test'] ?? FALSE) === TRUE) {
        $this->writer->checkSettings();
        return Answer::ok(['test' => TRUE]);
      }
    }
    catch (InvalidPayloadException $e) {
      return Answer::error(400, $e->getMessage());
    }
    catch (SetupException $e) {
      return Answer::error(500, $e->getMessage());
    }

    // BirchSeek can send a delivery again while the first request still copies
    // images.
    if (!$this->lock->acquire('birchseek', self::LOCK_SECONDS)) {
      $this->lock->wait('birchseek', 20);
      if (!$this->lock->acquire('birchseek', self::LOCK_SECONDS)) {
        return Answer::error(500, 'Another delivery is in progress.');
      }
    }

    try {
      return Answer::ok($this->log->findResult($delivery_id) ?? $this->save($article, $delivery_id));
    }
    catch (\Throwable $e) {
      Error::logException($this->logger, $e);
      $this->log->addFailure($delivery_id, $article->title, $e->getMessage());
      return Answer::error(500, $e instanceof SetupException ? $e->getMessage() : 'Drupal could not save the article.');
    }
    finally {
      $this->lock->release('birchseek');
    }
  }

  /**
   * Writes the article and records the result.
   */
  private function save(Article $article, string $delivery_id): array {
    $result = $this->writer->write($article);
    $this->log->addSuccess($delivery_id, $article->title, $result);
    return $result;
  }

}
