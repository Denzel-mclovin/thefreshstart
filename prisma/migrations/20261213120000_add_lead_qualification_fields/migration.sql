
-- AlterEnum
ALTER TYPE "LeadStatus" ADD VALUE 'LONG_RUNWAY';

-- AlterTable
ALTER TABLE "answers" ADD COLUMN "questionKey" TEXT;

-- AlterTable
ALTER TABLE "leads"
ADD COLUMN "applicationVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "breakdownRequestedAt" TIMESTAMP(3),
ADD COLUMN "consentEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "consentIp" TEXT,
ADD COLUMN "consentSms" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "consentSmsAt" TIMESTAMP(3),
ADD COLUMN "consentSmsText" TEXT,
ADD COLUMN "consentUserAgent" TEXT,
ADD COLUMN "lane" TEXT,
ADD COLUMN "q3Investment" TEXT,
ADD COLUMN "q4Timeline" TEXT,
ADD COLUMN "q5DecisionMaker" TEXT,
ADD COLUMN "q6WorkIncome" TEXT,
ADD COLUMN "q7FitStatement" TEXT,
ADD COLUMN "qualifiedNotifiedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "leads_lane_idx" ON "leads"("lane");
