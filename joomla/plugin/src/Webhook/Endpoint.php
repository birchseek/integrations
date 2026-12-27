<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Webhook;

use Joomla\CMS\Application\CMSApplicationInterface;
use Joomla\CMS\Application\SiteApplication;
use Joomla\CMS\Uri\Uri;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * The public address that BirchSeek posts to, for example https://example.com/index.php/birchseek/deliver
 */
final class Endpoint
{
    private const PATH = 'birchseek/deliver';

    private const MAX_BODY_BYTES = 10 * 1024 * 1024;

    public static function url(CMSApplicationInterface $app): string
    {
        $root = Uri::getInstance(Uri::root());

        // BirchSeek posts over https only.
        $root->setScheme('https');

        return $root->toString() . ($app->get('sef_rewrite') ? '' : 'index.php/') . self::PATH;
    }

    public static function isRequested(): bool
    {
        $path = substr(Uri::getInstance()->getPath(), \strlen(Uri::base(true)));

        return trim(preg_replace('~^/index\.php(?=/)~', '', $path), '/') === self::PATH;
    }

    public static function answer(SiteApplication $app, Receiver $receiver): never
    {
        // A PHP warning on a site that shows errors must not get into the JSON.
        ob_start();

        $input  = $app->getInput();
        $answer = $receiver->handle(
            $input->getMethod(),
            $input->server->getString('HTTP_X_BIRCHSEEK_SIGNATURE', ''),
            $input->server->getString('HTTP_X_BIRCHSEEK_DELIVERY_ID', ''),
            // A longer body is cut, and then its signature is wrong.
            (string) file_get_contents('php://input', false, null, 0, self::MAX_BODY_BYTES)
        );

        $app->setHeader('status', $answer->status, true);
        $app->setHeader('Content-Type', 'application/json; charset=utf-8', true);
        $app->setHeader('Cache-Control', 'no-store', true);

        if ($answer->status === 405) {
            $app->setHeader('Allow', 'POST', true);
        }

        ob_end_clean();
        $app->sendHeaders();

        echo json_encode($answer->body, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);

        $app->close();

        exit;
    }
}
