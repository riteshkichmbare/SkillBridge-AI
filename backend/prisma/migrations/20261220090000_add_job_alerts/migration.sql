-- The weekly email about new jobs that match a job seeker's skills. On until they turn it off.

-- AlterTable
ALTER TABLE `users` ADD COLUMN `job_alerts` BOOLEAN NOT NULL DEFAULT true;
