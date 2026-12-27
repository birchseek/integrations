<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Field;

use BirchSeek\Plugin\System\Birchseek\Webhook\Endpoint;
use Joomla\CMS\Factory;
use Joomla\CMS\Form\FormField;
use Joomla\CMS\Language\Text;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

final class EndpointField extends FormField
{
    protected $type = 'Endpoint';

    protected function getInput(): string
    {
        $app = Factory::getApplication();
        $app->getDocument()->getWebAssetManager()
            ->registerAndUseScript('plg_system_birchseek.copy', 'plg_system_birchseek/copy.js', [], ['defer' => true]);

        return '<div class="input-group">'
            . '<input type="text" class="form-control" readonly id="' . $this->id . '"'
            . ' value="' . htmlspecialchars(Endpoint::url($app), ENT_QUOTES) . '">'
            . '<button type="button" class="btn btn-secondary" data-birchseek-copy="' . $this->id . '"'
            . ' data-copied="' . Text::_('PLG_SYSTEM_BIRCHSEEK_COPIED', true) . '">'
            . Text::_('PLG_SYSTEM_BIRCHSEEK_COPY') . '</button></div>';
    }
}
