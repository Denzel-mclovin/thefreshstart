-- AlterTable
-- Additive, nullable columns for the Fresh Start calculator's Telegram reply
-- threading. Existing rows get NULL; existing code ignores them. Safe to revert.
ALTER TABLE "leads"
ADD COLUMN "telegramAlertMessageId" INTEGER,
ADD COLUMN "telegramCalcMessageId" INTEGER;
