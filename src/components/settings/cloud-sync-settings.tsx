"use client";

import * as React from "react";
import { Cloud, CloudOff, HardDrive } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { isCloudSyncEnabled, setCloudSyncEnabled } from "@/lib/offline/cloud-sync-preference.client";

export function CloudSyncSettings({ userId }: { userId: string }) {
  const [enabled, setEnabled] = React.useState(true);

  React.useEffect(() => {
    window.queueMicrotask(() => setEnabled(isCloudSyncEnabled(userId)));
  }, [userId]);

  function update(next: boolean) {
    setEnabled(next);
    setCloudSyncEnabled(userId, next);
  }

  const StatusIcon = enabled ? Cloud : CloudOff;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4 rounded-xl border bg-gradient-to-br from-sky-500/10 via-card to-violet-500/10 p-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
            <StatusIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="font-medium">Offline changes sync</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {enabled
                ? "Queued offline edits upload when this device reconnects."
                : "Queued edits stay on this device until you turn sync back on."}
            </p>
          </div>
        </div>
        <Switch checked={enabled} onCheckedChange={update} aria-label="Sync offline changes to cloud" />
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3">
          <Cloud className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>Projects, tasks, notes, reminders and finance records save in your Supabase database.</span>
        </div>
        <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3">
          <HardDrive className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>Attachments and profile images save in private Supabase file storage.</span>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        This switch controls queued offline edits on this device. Normal online saves continue to work. Pending edits are kept when sync is off.
      </p>
    </div>
  );
}
