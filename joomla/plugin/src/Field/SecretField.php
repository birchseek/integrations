<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Field;

use Joomla\CMS\Form\FormField;
use Joomla\CMS\Language\Text;
use Joomla\Registry\Registry;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * A password field that never prints the saved secret and keeps it when the field stays empty.
 */
final class SecretField extends FormField
{
    protected $type = 'Secret';

    protected function getInput(): string
    {
        $hint = $this->savedSecret() === '' ? 'whsec_...' : Text::_('PLG_SYSTEM_BIRCHSEEK_SECRET_SAVED');

        return '<input type="password" class="form-control" autocomplete="new-password" spellcheck="false"'
            . ' id="' . $this->id . '" name="' . $this->name . '" placeholder="' . htmlspecialchars($hint, ENT_QUOTES) . '">';
    }

    public function filter($value, $group = null, ?Registry $input = null): string
    {
        return trim((string) $value) ?: $this->savedSecret();
    }

    private function savedSecret(): string
    {
        $db    = $this->getDatabase();
        $query = $db->createQuery()
            ->select($db->quoteName('params'))
            ->from($db->quoteName('#__extensions'))
            ->where($db->quoteName('type') . ' = ' . $db->quote('plugin'))
            ->where($db->quoteName('folder') . ' = ' . $db->quote('system'))
            ->where($db->quoteName('element') . ' = ' . $db->quote('birchseek'));

        return (string) (new Registry($db->setQuery($query)->loadResult()))->get('secret', '');
    }
}
