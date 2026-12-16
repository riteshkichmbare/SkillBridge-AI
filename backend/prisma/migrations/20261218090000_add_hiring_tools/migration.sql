-- AlterTable
ALTER TABLE `profiles` ADD COLUMN `open_to_companies` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `companies` ADD COLUMN `templates` JSON NULL;

-- AlterTable
ALTER TABLE `job_posts` ADD COLUMN `has_test` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `questions` JSON NULL;

-- AlterTable
ALTER TABLE `applications` ADD COLUMN `answers` JSON NULL,
    ADD COLUMN `interview_reply` VARCHAR(20) NULL,
    ADD COLUMN `interview_reply_note` VARCHAR(500) NULL,
    ADD COLUMN `reached` VARCHAR(20) NOT NULL DEFAULT 'applied',
    ADD COLUMN `reject_reason` VARCHAR(30) NULL,
    ADD COLUMN `stage_note` VARCHAR(1000) NULL;

-- The furthest stage of the applications that are already there.
UPDATE `applications` SET `reached` = `stage` WHERE `stage` <> 'rejected';

-- CreateTable
CREATE TABLE `job_invitations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `message` VARCHAR(500) NULL,
    `declined` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `job_invitations_user_id_idx`(`user_id`),
    UNIQUE INDEX `job_invitations_post_id_user_id_key`(`post_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_tests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `questions` JSON NOT NULL,
    `chosen` JSON NOT NULL,
    `correct` INTEGER NOT NULL DEFAULT 0,
    `total` INTEGER NOT NULL,
    `leaves` INTEGER NOT NULL DEFAULT 0,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ends_at` DATETIME(3) NOT NULL,
    `finished_at` DATETIME(3) NULL,

    INDEX `job_tests_user_id_idx`(`user_id`),
    UNIQUE INDEX `job_tests_post_id_user_id_key`(`post_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_messages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `application_id` INTEGER NOT NULL,
    `from_recruiter` BOOLEAN NOT NULL,
    `text` VARCHAR(2000) NOT NULL,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `application_messages_application_id_idx`(`application_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `job_invitations` ADD CONSTRAINT `job_invitations_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `job_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_invitations` ADD CONSTRAINT `job_invitations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_tests` ADD CONSTRAINT `job_tests_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `job_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_tests` ADD CONSTRAINT `job_tests_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_messages` ADD CONSTRAINT `application_messages_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
