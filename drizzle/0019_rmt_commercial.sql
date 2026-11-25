CREATE TABLE `rmt_ad_campaigns` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`owner_revision` integer NOT NULL,
	`tier` text NOT NULL,
	`state` text NOT NULL,
	`mode` text,
	`subtotal` integer NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`checkout_started` integer,
	`checkout_origin` text,
	`stripe_session` text,
	`stripe_intent` text,
	`stripe_charge` text,
	`tax` integer DEFAULT 0 NOT NULL,
	`gross` integer DEFAULT 0 NOT NULL,
	`fee` integer,
	`refunded` integer DEFAULT 0 NOT NULL,
	`starts` integer,
	`ends` integer,
	`reviewer` text,
	`reason` text,
	CONSTRAINT "rmt_ad_valid_tier" CHECK("rmt_ad_campaigns"."tier" in ('featured','spotlight','premier')),
	CONSTRAINT "rmt_ad_valid_state" CHECK("rmt_ad_campaigns"."state" in ('requested','approved','checkout','active','rejected','expired','canceled','reversed')),
	CONSTRAINT "rmt_ad_valid_mode" CHECK("rmt_ad_campaigns"."mode" is null or "rmt_ad_campaigns"."mode" in ('live','test'))
);
--> statement-breakpoint
CREATE INDEX `rmt_ad_owner` ON `rmt_ad_campaigns` (`user_id`,`created`);--> statement-breakpoint
CREATE INDEX `rmt_ad_inventory` ON `rmt_ad_campaigns` (`tier`,`state`,`ends`);--> statement-breakpoint
CREATE UNIQUE INDEX `rmt_ad_stripe_session` ON `rmt_ad_campaigns` (`stripe_session`);--> statement-breakpoint
CREATE UNIQUE INDEX `rmt_ad_stripe_intent` ON `rmt_ad_campaigns` (`stripe_intent`);--> statement-breakpoint
CREATE UNIQUE INDEX `rmt_ad_stripe_charge` ON `rmt_ad_campaigns` (`stripe_charge`);--> statement-breakpoint
CREATE TABLE `rmt_ad_metrics` (
	`campaign_id` text NOT NULL,
	`day` text NOT NULL,
	`kind` text NOT NULL,
	`count` integer NOT NULL,
	`seen` text NOT NULL,
	PRIMARY KEY(`campaign_id`, `day`, `kind`),
	FOREIGN KEY (`campaign_id`) REFERENCES `rmt_ad_campaigns`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "rmt_ad_metric_kind" CHECK("rmt_ad_metrics"."kind" in ('impression','click'))
);
--> statement-breakpoint
CREATE TABLE `lammb_market_observations` (
	`hour` integer PRIMARY KEY NOT NULL,
	`observed` integer NOT NULL,
	`ask` integer NOT NULL,
	`hashvalue` integer NOT NULL,
	`depth` integer NOT NULL,
	`pool_bps` integer NOT NULL,
	`market_bps` integer NOT NULL
);
