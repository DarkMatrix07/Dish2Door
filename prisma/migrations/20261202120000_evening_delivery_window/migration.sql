-- Evening delivery is the only slot. Orders open at 6:00 AM and close at 4:45 PM
-- unless an admin has already chosen a different evening close time.
ALTER TABLE "SystemSettings" ADD COLUMN "nightOpenMinute" INTEGER NOT NULL DEFAULT 360;

ALTER TABLE "SystemSettings" ALTER COLUMN "nightCutoffMinute" SET DEFAULT 1005;

UPDATE "SystemSettings"
SET "nightCutoffMinute" = 1005
WHERE "nightCutoffMinute" = 1065;
