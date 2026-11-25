CREATE TABLE `lammb_braiins_credential` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` text NOT NULL,
	`nonce` text NOT NULL,
	`ciphertext` text NOT NULL,
	`verified_at` integer NOT NULL,
	CONSTRAINT "lammb_braiins_singleton" CHECK("lammb_braiins_credential"."id"=1)
);
