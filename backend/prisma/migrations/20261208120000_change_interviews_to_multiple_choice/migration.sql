-- Interviews become multiple-choice tests. Old interviews with written answers cannot be shown
-- in the new format, so they are removed.
DELETE FROM `interviews`;

-- AlterTable
ALTER TABLE `interview_answers` DROP COLUMN `answer`,
    DROP COLUMN `clarity`,
    DROP COLUMN `correctness`,
    DROP COLUMN `depth`,
    DROP COLUMN `feedback`,
    DROP COLUMN `sample_answer`,
    ADD COLUMN `chosen_option` INTEGER NULL,
    ADD COLUMN `correct_option` INTEGER NOT NULL,
    ADD COLUMN `explanation` TEXT NOT NULL,
    ADD COLUMN `options` JSON NOT NULL;
