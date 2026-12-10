-- The personal details on the profile page: contact, education and links.

-- CreateTable
CREATE TABLE `profiles` (
    `user_id` INTEGER NOT NULL,
    `phone` VARCHAR(20) NULL,
    `city` VARCHAR(100) NULL,
    `about` VARCHAR(500) NULL,
    `college` VARCHAR(200) NULL,
    `course` VARCHAR(100) NULL,
    `semester` VARCHAR(50) NULL,
    `graduation_year` INTEGER NULL,
    `linkedin` VARCHAR(300) NULL,
    `github` VARCHAR(300) NULL,
    `portfolio` VARCHAR(300) NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `profiles` ADD CONSTRAINT `profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
