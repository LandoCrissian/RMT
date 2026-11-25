CREATE TABLE `lammb_spot_evidence` (
	`hour` integer PRIMARY KEY NOT NULL,
	`observed` integer NOT NULL,
	`usd_cents` integer NOT NULL,
	`bid` integer NOT NULL,
	`bid_depth` integer NOT NULL
);
