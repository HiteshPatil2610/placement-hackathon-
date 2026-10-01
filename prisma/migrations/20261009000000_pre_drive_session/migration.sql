-- Drive Day Logistics, "Before the drive": the pre-placement talk.
--
-- An admin now says whether there is a talk, and whether it is online (a
-- meeting link and a date/time) or offline (a venue and a date/time). Same
-- three columns on a department's own drive ("Drive") and on a department's
-- instance of a central drive ("DriveDepartmentConfig").
--
-- Nullable and additive. NULL mode means "not answered", which is what every
-- existing drive is: an existing pptLink still reads as an online talk.

-- CreateEnum
CREATE TYPE "PreDriveSessionMode" AS ENUM ('NONE', 'ONLINE', 'OFFLINE');

-- AlterTable
ALTER TABLE "Drive" ADD COLUMN     "pptAt" TIMESTAMP(3),
ADD COLUMN     "pptMode" "PreDriveSessionMode",
ADD COLUMN     "pptVenue" TEXT;

-- AlterTable
ALTER TABLE "DriveDepartmentConfig" ADD COLUMN     "pptAt" TIMESTAMP(3),
ADD COLUMN     "pptMode" "PreDriveSessionMode",
ADD COLUMN     "pptVenue" TEXT;
