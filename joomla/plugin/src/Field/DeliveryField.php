<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Field;

use BirchSeek\Plugin\System\Birchseek\Webhook\DeliveryLog;
use Joomla\CMS\Form\FormField;
use Joomla\CMS\HTML\HTMLHelper;
use Joomla\CMS\Language\Text;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

final class DeliveryField extends FormField
{
    protected $type = 'Delivery';

    protected function getInput(): string
    {
        $delivery = (new DeliveryLog($this->getDatabase()))->latest();

        if (!$delivery) {
            return '<p class="form-control-plaintext">' . Text::_('PLG_SYSTEM_BIRCHSEEK_DELIVERY_NONE') . '</p>';
        }

        $lines = [
            HTMLHelper::_('date', $delivery->received, Text::_('DATE_FORMAT_LC6')),
            $delivery->title,
            $delivery->accepted
                ? Text::sprintf('PLG_SYSTEM_BIRCHSEEK_DELIVERY_OK', $delivery->result['status'], $delivery->result['id'])
                : Text::sprintf('PLG_SYSTEM_BIRCHSEEK_DELIVERY_FAILED', $delivery->result['error']),
        ];

        return '<p class="form-control-plaintext">'
            . implode('<br>', array_map(static fn (string $line) => htmlspecialchars($line, ENT_QUOTES), $lines))
            . '</p>';
    }
}
