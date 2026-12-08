-- AlterTable
ALTER TABLE "store_settings" ADD COLUMN     "autoReportEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoReportHour" INTEGER NOT NULL DEFAULT 23,
ADD COLUMN     "autoReportMinute" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastAutoReportDate" VARCHAR(10),
ADD COLUMN     "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Tashkent';
