-- Skill tests and the badges for passing them.

-- A skill test is about one skill and no job.
ALTER TABLE `interviews` MODIFY `job_id` INTEGER NULL;
ALTER TABLE `interviews` ADD COLUMN `skill` VARCHAR(100) NULL;

-- CreateTable
CREATE TABLE `skill_badges` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `skill` VARCHAR(100) NOT NULL,
    `percent` INTEGER NOT NULL,
    `interview_id` INTEGER NOT NULL,
    `earned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `skill_badges_interview_id_idx`(`interview_id`),
    UNIQUE INDEX `skill_badges_user_id_skill_key`(`user_id`, `skill`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `skill_badges` ADD CONSTRAINT `skill_badges_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `skill_badges` ADD CONSTRAINT `skill_badges_interview_id_fkey` FOREIGN KEY (`interview_id`) REFERENCES `interviews`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
