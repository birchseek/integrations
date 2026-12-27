CREATE TABLE IF NOT EXISTS "#__birchseek_articles" (
  "article_id" varchar(36) NOT NULL,
  "content_id" bigint NOT NULL,
  "json_ld" text,
  PRIMARY KEY ("article_id")
);
CREATE INDEX IF NOT EXISTS "#__birchseek_articles_idx_content_id" ON "#__birchseek_articles" ("content_id");

CREATE TABLE IF NOT EXISTS "#__birchseek_deliveries" (
  "id" serial NOT NULL,
  "delivery_id" varchar(64) NOT NULL,
  "received" timestamp without time zone NOT NULL,
  "title" varchar(255) NOT NULL,
  "accepted" smallint NOT NULL,
  "result" text NOT NULL,
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "#__birchseek_deliveries_idx_delivery_id" ON "#__birchseek_deliveries" ("delivery_id");
