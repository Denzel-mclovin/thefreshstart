-- AlterTable
-- Additive, nullable columns for the Fresh Start calculator's Telegram reply
-- threading. Existing rows get NULL; existing code ignores them. Safe to revert.
--
-- IF NOT EXISTS so this stays a no-op if the columns were already added by hand
-- (e.g. in the Supabase SQL editor) before `prisma migrate deploy` runs it.
ALTER TABLE "leads"
ADD COLUMN IF NOT EXISTS "telegramAlertMessageId" INTEGER,
ADD COLUMN IF NOT EXISTS "telegramCalcMessageId" INTEGER;
