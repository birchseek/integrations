CREATE TABLE IF NOT EXISTS `#__birchseek_articles` (
  `article_id` char(36) NOT NULL,
  `content_id` int unsigned NOT NULL,
  `json_ld` mediumtext,
  PRIMARY KEY (`article_id`),
  KEY `idx_content_id` (`content_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 DEFAULT COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `#__birchseek_deliveries` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `delivery_id` varchar(64) NOT NULL,
  `received` datetime NOT NULL,
  `title` varchar(255) NOT NULL,
  `accepted` tinyint NOT NULL,
  `result` text NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_delivery_id` (`delivery_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 DEFAULT COLLATE=utf8mb4_unicode_ci;
