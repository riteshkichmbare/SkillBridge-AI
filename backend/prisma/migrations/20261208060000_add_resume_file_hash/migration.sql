-- AlterTable
ALTER TABLE `resumes` ADD COLUMN `file_hash` CHAR(64) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `resumes_user_id_file_hash_key` ON `resumes`(`user_id`, `file_hash`);

