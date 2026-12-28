<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Webhook;

use BirchSeek\Plugin\System\Birchseek\Article\Article;
use BirchSeek\Plugin\System\Birchseek\Article\ArticleWriter;
use BirchSeek\Plugin\System\Birchseek\Article\SetupError;
use Joomla\CMS\Log\Log;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * Checks a delivery and gives the answer for it. The rules are at https://birchseek.com/docs/webhook/
 */
final class Receiver
{
    private const NAME = 'joomla/1.0.1';

    public function __construct(
        private readonly string $secret,
        private readonly ArticleWriter $writer,
        private readonly DeliveryLog $log,
        private readonly string $lockFolder
    ) {
    }

    public function handle(string $method, string $signature, string $deliveryId, string $body): Answer
    {
        if ($method !== 'POST') {
            return Answer::error(405, 'Use POST.');
        }

        if (!Signature::isValid($signature, $body, $this->secret, time())) {
            return Answer::error(401, 'The signature is not valid.');
        }

        $payload = json_decode($body, true);

        if (!\is_array($payload)) {
            return Answer::error(400, 'The body is not valid JSON.');
        }

        return match ($payload['event'] ?? null) {
            'ping'              => Answer::ok(['receiver' => self::NAME]),
            'article.published' => $this->receiveArticle($payload, $deliveryId),
            default             => Answer::error(400, 'The event is not known.'),
        };
    }

    private function receiveArticle(array $payload, string $deliveryId): Answer
    {
        try {
            $article = Article::fromPayload($payload['article'] ?? null);
        } catch (InvalidPayload $e) {
            return Answer::error(400, $e->getMessage());
        }

        if (($payload['test'] ?? false) === true) {
            try {
                $this->writer->checkDefaults();
            } catch (SetupError $e) {
                return Answer::error(500, $e->getMessage());
            }

            return Answer::ok(['test' => true]);
        }

        $lock = $this->lock();

        try {
            return Answer::ok($this->log->findResult($deliveryId) ?? $this->save($article, $deliveryId));
        } catch (\Throwable $e) {
            $message = $e instanceof SetupError ? $e->getMessage() : 'Joomla could not save the article.';

            Log::add('BirchSeek: ' . $e->getMessage(), Log::ERROR, 'plg_system_birchseek');
            $this->log->addFailure($deliveryId, $article->title, $e->getMessage());

            return Answer::error(500, $message);
        } finally {
            if ($lock) {
                fclose($lock);
            }
        }
    }

    private function save(Article $article, string $deliveryId): array
    {
        $result = $this->writer->write($article);

        $this->log->addSuccess($deliveryId, $article->title, $result);

        return $result;
    }

    /**
     * One delivery at a time: BirchSeek can send a delivery again while the first request still copies images.
     *
     * @return  resource|false
     */
    private function lock()
    {
        $file = @fopen($this->lockFolder . '/birchseek.lock', 'c');

        if ($file) {
            flock($file, LOCK_EX);
        }

        return $file;
    }
}
