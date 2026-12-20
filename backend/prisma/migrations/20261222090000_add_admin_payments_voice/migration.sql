-- The admin panel can block users. Job seekers can buy Premium, recruiters can feature a job (Razorpay).
-- AI features with a daily limit count their uses. Spoken mock interviews are saved.

-- AlterTable
ALTER TABLE `users` ADD COLUMN `blocked_at` DATETIME(3) NULL,
    ADD COLUMN `premium_until` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `job_posts` ADD COLUMN `featured_until` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `plan` VARCHAR(20) NOT NULL,
    `post_id` INTEGER NULL,
    `amount` INTEGER NOT NULL,
    `order_id` VARCHAR(64) NOT NULL,
    `payment_id` VARCHAR(64) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'created',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `paid_at` DATETIME(3) NULL,

    UNIQUE INDEX `payments_order_id_key`(`order_id`),
    UNIQUE INDEX `payments_payment_id_key`(`payment_id`),
    INDEX `payments_user_id_idx`(`user_id`),
    INDEX `payments_post_id_idx`(`post_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_uses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_uses_user_id_kind_created_at_idx`(`user_id`, `kind`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voice_interviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `questions` JSON NOT NULL,
    `answers` JSON NULL,
    `score` DOUBLE NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'in_progress',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `voice_interviews_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `job_posts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_uses` ADD CONSTRAINT `ai_uses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voice_interviews` ADD CONSTRAINT `voice_interviews_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
