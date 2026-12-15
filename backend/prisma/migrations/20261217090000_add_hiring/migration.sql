-- The Recruiter portal: account types, companies, job posts and applications.

-- AlterTable
ALTER TABLE `users` ADD COLUMN `account_type` VARCHAR(20) NULL;

-- Everyone who already has an account uses the app as a job seeker.
UPDATE `users` SET `account_type` = 'seeker';

-- CreateTable
CREATE TABLE `companies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `website` VARCHAR(300) NULL,
    `industry` VARCHAR(100) NOT NULL,
    `size` VARCHAR(20) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `about` VARCHAR(1500) NOT NULL,
    `logo` TEXT NULL,
    `contact_title` VARCHAR(100) NOT NULL,
    `contact_email` VARCHAR(320) NOT NULL,
    `contact_phone` VARCHAR(20) NULL,
    `verified` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `companies_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_posts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `company_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `type` VARCHAR(20) NOT NULL,
    `workplace` VARCHAR(20) NOT NULL,
    `city` VARCHAR(100) NULL,
    `pay_min` INTEGER NULL,
    `pay_max` INTEGER NULL,
    `pay_period` VARCHAR(10) NOT NULL DEFAULT 'month',
    `openings` INTEGER NOT NULL DEFAULT 1,
    `last_date` DATE NOT NULL,
    `education` VARCHAR(200) NULL,
    `experience` VARCHAR(20) NOT NULL DEFAULT 'fresher',
    `status` VARCHAR(20) NOT NULL DEFAULT 'open',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `job_posts_company_id_idx`(`company_id`),
    INDEX `job_posts_status_last_date_idx`(`status`, `last_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_post_skills` (
    `post_id` INTEGER NOT NULL,
    `skill_id` INTEGER NOT NULL,
    `required` BOOLEAN NOT NULL,

    PRIMARY KEY (`post_id`, `skill_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `applications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `resume_id` INTEGER NULL,
    `name` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `message` VARCHAR(1000) NULL,
    `profile` JSON NOT NULL,
    `score` DOUBLE NOT NULL,
    `skill_details` JSON NOT NULL,
    `stage` VARCHAR(20) NOT NULL DEFAULT 'applied',
    `stage_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `interview_at` DATETIME(3) NULL,
    `interview_info` VARCHAR(500) NULL,
    `note` VARCHAR(2000) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `applications_user_id_idx`(`user_id`),
    INDEX `applications_resume_id_idx`(`resume_id`),
    UNIQUE INDEX `applications_post_id_user_id_key`(`post_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `companies` ADD CONSTRAINT `companies_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_posts` ADD CONSTRAINT `job_posts_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_post_skills` ADD CONSTRAINT `job_post_skills_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `job_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_post_skills` ADD CONSTRAINT `job_post_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `job_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_resume_id_fkey` FOREIGN KEY (`resume_id`) REFERENCES `resumes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
