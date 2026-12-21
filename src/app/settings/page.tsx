import { db, shouldShowVolumeWarning } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { settings } from "@/db/schema";
import { SettingsClient, type SettingsDTO } from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  ensureTablesExist();
  const row = db.select().from(settings).limit(1).get();

  const initial: SettingsDTO = {
    dailyMinutesAvailable: row?.dailyMinutesAvailable ?? 60,
    weeklyApplicationTarget: row?.weeklyApplicationTarget ?? 5,
    theme: row?.theme ?? "system",
    pauseStartDate: row?.pauseStartDate ?? null,
    pauseEndDate: row?.pauseEndDate ?? null,
    targetApplyDate: row?.targetApplyDate ?? null,
    targetReadyDate: row?.targetReadyDate ?? null,
    letterToSelf: row?.letterToSelf ?? null,
    lastBackupAt: row?.lastBackupAt ?? null,
  };

  return (
    <SettingsClient
      initial={initial}
      showVolumeWarning={shouldShowVolumeWarning()}
    />
  );
}
