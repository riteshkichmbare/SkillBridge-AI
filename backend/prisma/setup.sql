-- Creates the app's database and login on your own computer. Safe to run more than once.
-- Run it as root from the backend folder. See README.md.

CREATE DATABASE IF NOT EXISTS skillbridge;

CREATE USER IF NOT EXISTS 'skillbridge'@'localhost';
ALTER USER 'skillbridge'@'localhost' IDENTIFIED BY 'skillbridge';

GRANT ALL PRIVILEGES ON skillbridge.* TO 'skillbridge'@'localhost';
-- Lets Prisma create its temporary database when you change a table.
GRANT ALL PRIVILEGES ON `prisma_migrate_shadow_db_%`.* TO 'skillbridge'@'localhost';

SELECT 'Database is ready' AS result;
