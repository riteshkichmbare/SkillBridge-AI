-- The public profile page at /u/<slug>. Off by default.
ALTER TABLE `profiles` ADD COLUMN `public_on` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `public_slug` VARCHAR(30) NULL,
    ADD COLUMN `public_show` JSON NULL;

-- CreateIndex
CREATE UNIQUE INDEX `profiles_public_slug_key` ON `profiles`(`public_slug`);
