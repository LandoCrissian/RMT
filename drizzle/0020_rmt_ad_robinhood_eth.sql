ALTER TABLE `rmt_ad_campaigns` ADD `eth_recipient` text;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_wei` text;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_rate` text;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_expires` integer;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_hash` text;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_payer` text;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_block` integer;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_block_hash` text;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_paid_at` integer;--> statement-breakpoint
ALTER TABLE `rmt_ad_campaigns` ADD `eth_review` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `rmt_ad_eth_quote` ON `rmt_ad_campaigns` (`eth_recipient`,`eth_wei`);--> statement-breakpoint
CREATE UNIQUE INDEX `rmt_ad_eth_hash` ON `rmt_ad_campaigns` (`eth_hash`);