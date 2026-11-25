CREATE TABLE `lammb_btc_entries` (
	`txid` text PRIMARY KEY NOT NULL,
	`address` text NOT NULL,
	`category` text NOT NULL,
	`delta` integer NOT NULL,
	`fee` integer NOT NULL,
	`height` integer NOT NULL,
	`block_hash` text NOT NULL,
	`occurred` integer NOT NULL,
	`recorded` integer NOT NULL,
	`actor` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lammb_btc_address_time` ON `lammb_btc_entries` (`address`,`height`);--> statement-breakpoint
CREATE TABLE `lammb_weekly_reports` (
	`day` integer PRIMARY KEY NOT NULL,
	`saved` integer NOT NULL,
	`report` text NOT NULL
);
