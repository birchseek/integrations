<?php

/**
 * @package     BirchSeek.Plugin
 * @subpackage  System.birchseek
 *
 * @copyright   (C) 2026 BirchSeek <https://birchseek.com>
 * @license     GNU General Public License version 2 or later; see LICENSE.txt
 */

namespace BirchSeek\Plugin\System\Birchseek\Webhook;

use Joomla\CMS\Factory;
use Joomla\Database\DatabaseInterface;
use Joomla\Database\ParameterType;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * The last deliveries: to answer a repeated one with the same result, and to show the last one in the settings.
 */
final class DeliveryLog
{
    private const KEEP = 100;

    private const TABLE = '#__birchseek_deliveries';

    public function __construct(private readonly DatabaseInterface $db)
    {
    }

    public function findResult(string $deliveryId): ?array
    {
        $query = $this->db->createQuery()
            ->select($this->db->quoteName('result'))
            ->from($this->db->quoteName(self::TABLE))
            ->where($this->db->quoteName('delivery_id') . ' = :delivery')
            ->where($this->db->quoteName('accepted') . ' = 1')
            ->bind(':delivery', $deliveryId);

        $result = $this->db->setQuery($query, 0, 1)->loadResult();

        return $deliveryId !== '' && $result ? json_decode($result, true) : null;
    }

    public function addSuccess(string $deliveryId, string $title, array $result): void
    {
        $this->add($deliveryId, $title, 1, $result);
    }

    public function addFailure(string $deliveryId, string $title, string $error): void
    {
        $this->add($deliveryId, $title, 0, ['error' => mb_substr($error, 0, 1000)]);
    }

    /**
     * @return  ?object  With received, title, accepted and result
     */
    public function latest(): ?object
    {
        $query = $this->db->createQuery()
            ->select('*')
            ->from($this->db->quoteName(self::TABLE))
            ->order($this->db->quoteName('id') . ' DESC');
        $row   = $this->db->setQuery($query, 0, 1)->loadObject();

        if ($row) {
            $row->result = json_decode($row->result, true);
        }

        return $row ?: null;
    }

    private function add(string $deliveryId, string $title, int $accepted, array $result): void
    {
        $row = (object) [
            'delivery_id' => mb_substr($deliveryId, 0, 64),
            'received'    => Factory::getDate()->toSql(),
            'title'       => mb_substr($title, 0, 255),
            'accepted'    => $accepted,
            'result'      => json_encode($result, JSON_INVALID_UTF8_SUBSTITUTE),
        ];

        $this->db->insertObject(self::TABLE, $row);
        $this->deleteOld();
    }

    private function deleteOld(): void
    {
        $query = $this->db->createQuery()
            ->select($this->db->quoteName('id'))
            ->from($this->db->quoteName(self::TABLE))
            ->order($this->db->quoteName('id') . ' DESC');
        $newestOld = (int) $this->db->setQuery($query, self::KEEP, 1)->loadResult();

        $query = $this->db->createQuery()
            ->delete($this->db->quoteName(self::TABLE))
            ->where($this->db->quoteName('id') . ' <= :id')
            ->bind(':id', $newestOld, ParameterType::INTEGER);

        $this->db->setQuery($query)->execute();
    }
}
