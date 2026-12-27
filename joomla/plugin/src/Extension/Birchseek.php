<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Extension;

use BirchSeek\Plugin\System\Birchseek\Article\ArticleDefaults;
use BirchSeek\Plugin\System\Birchseek\Article\ArticleLinks;
use BirchSeek\Plugin\System\Birchseek\Article\ArticleWriter;
use BirchSeek\Plugin\System\Birchseek\Media\ImageLibrary;
use BirchSeek\Plugin\System\Birchseek\Page\ArticleHead;
use BirchSeek\Plugin\System\Birchseek\Webhook\DeliveryLog;
use BirchSeek\Plugin\System\Birchseek\Webhook\Endpoint;
use BirchSeek\Plugin\System\Birchseek\Webhook\Receiver;
use Joomla\CMS\Event\Application\BeforeCompileHeadEvent;
use Joomla\CMS\Plugin\CMSPlugin;
use Joomla\CMS\User\UserFactoryAwareTrait;
use Joomla\Database\DatabaseAwareInterface;
use Joomla\Database\DatabaseAwareTrait;
use Joomla\Event\Priority;
use Joomla\Event\SubscriberInterface;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

final class Birchseek extends CMSPlugin implements SubscriberInterface, DatabaseAwareInterface
{
    use DatabaseAwareTrait;
    use UserFactoryAwareTrait;

    protected $autoloadLanguage = true;

    public static function getSubscribedEvents(): array
    {
        return [
            // After the other plugins, so that the router has all its rules and the page has all its tags.
            'onAfterInitialise'   => ['receive', Priority::MIN],
            'onBeforeCompileHead' => ['addHeadTags', Priority::MIN],
        ];
    }

    public function receive(): void
    {
        $app = $this->getApplication();

        if (!$app->isClient('site') || !Endpoint::isRequested()) {
            return;
        }

        $db       = $this->getDatabase();
        $writer   = new ArticleWriter(
            $app,
            $db,
            $this->getUserFactory(),
            new ArticleLinks($db),
            new ImageLibrary($app),
            ArticleDefaults::fromParams($this->params)
        );
        $receiver = new Receiver(
            (string) $this->params->get('secret'),
            $writer,
            new DeliveryLog($db),
            (string) $app->get('tmp_path')
        );

        Endpoint::answer($app, $receiver);
    }

    public function addHeadTags(BeforeCompileHeadEvent $event): void
    {
        $app = $this->getApplication();

        if ($app->isClient('site')) {
            (new ArticleHead($app, new ArticleLinks($this->getDatabase())))
                ->add($event->getDocument(), (bool) $this->params->get('social_tags', 1));
        }
    }
}
