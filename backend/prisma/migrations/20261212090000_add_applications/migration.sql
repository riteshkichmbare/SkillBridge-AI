-- The Applications board: jobs the user tracks from saved to offer.

-- CreateTable
CREATE TABLE `applications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `company` VARCHAR(200) NULL,
    `location` VARCHAR(100) NULL,
    `url` VARCHAR(500) NULL,
    `description` TEXT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'saved',
    `deadline` DATE NULL,
    `notes` TEXT NULL,
    `match_id` INTEGER NULL,
    `applied_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `applications_match_id_idx`(`match_id`),
    UNIQUE INDEX `applications_user_id_url_key`(`user_id`, `url`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_match_id_fkey` FOREIGN KEY (`match_id`) REFERENCES `match_results`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
