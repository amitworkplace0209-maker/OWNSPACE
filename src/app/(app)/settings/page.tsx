import type { Metadata } from "next";
import { requireUser, getProfile, getPreferences } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { PreferencesSettings } from "@/components/settings/preferences-settings";
import { PomodoroSettings } from "@/components/settings/pomodoro-settings";
import { PwaSettings } from "@/components/settings/pwa-settings";
import { ExportData } from "@/components/settings/export-data";
import { AccountSettings } from "@/components/settings/account-settings";
import {
  AppLockSettings,
  type LockSettings,
} from "@/components/security/app-lock-settings";
import { DeviceUnlockSettings } from "@/components/security/device-unlock-settings";
import { CloudSyncSettings } from "@/components/settings/cloud-sync-settings";
import Link from "next/link";
import { AlarmClock, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationSettingsButton } from "@/components/reminders/notification-settings";
import { getAppLockState } from "@/lib/dal/security";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

async function getAvatarUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.storage.from("ownspece-files").createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

export default async function SettingsPage() {
  const user = await requireUser();
  const [profile, prefs, lock] = await Promise.all([
    getProfile(user.id),
    getPreferences(user.id),
    getAppLockState(),
  ]);
  const avatarUrl = await getAvatarUrl(profile?.avatar_url ?? null);

  const lockSettings: LockSettings = {
    lockEnabled: lock.is_lock_enabled,
    hasMpin: lock.hasMpin,
    durationId: prefs?.lock_duration ?? "closed",
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Manage your profile, appearance and preferences." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>How you appear across Ownspece.</CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileSettings
              displayName={profile?.display_name ?? null}
              username={profile?.username ?? null}
              email={user.email ?? ""}
              avatarUrl={avatarUrl}
            />
          </CardContent>
        </Card>

        <Card id="appearance" className="scroll-mt-20">
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose how Ownspece looks.</CardDescription>
          </CardHeader>
          <CardContent>
            <AppearanceSettings
              defaultView={prefs?.default_view ?? "dashboard"}
              dailyNoteTime={prefs?.daily_note_time ?? null}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
            <CardDescription>Productivity and date/time defaults.</CardDescription>
          </CardHeader>
          <CardContent>
            <PreferencesSettings
              defaultView={prefs?.default_view ?? "dashboard"}
              dailyNoteTime={prefs?.daily_note_time ?? null}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pomodoro</CardTitle>
            <CardDescription>Defaults for new focus sessions.</CardDescription>
          </CardHeader>
          <CardContent>
            <PomodoroSettings
              focusMinutes={prefs?.focus_duration_minutes ?? 25}
              breakMinutes={prefs?.break_duration_minutes ?? 5}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alerts &amp; reminders</CardTitle>
            <CardDescription>Create a reminder and tune how this device alerts you.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <Button render={<Link href="/reminders?new=1" />}>
              <AlarmClock /> Create reminder
            </Button>
            <NotificationSettingsButton />
            <span className="flex basis-full items-center gap-1.5 text-xs text-muted-foreground">
              <BellRing aria-hidden="true" className="size-3.5" />
              Choose in-app alerts, system notifications, priority, quiet hours and batching.
            </span>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card id="cloud-storage" className="scroll-mt-20">
          <CardHeader>
            <CardTitle>Cloud storage &amp; sync</CardTitle>
            <CardDescription>See where Ownspece saves data and control pending offline uploads.</CardDescription>
          </CardHeader>
          <CardContent>
            <CloudSyncSettings userId={user.id} />
          </CardContent>
        </Card>

        <Card id="pwa" className="scroll-mt-20">
          <CardHeader>
            <CardTitle>App &amp; offline</CardTitle>
            <CardDescription>
              Install Ownspece, and manage what is stored on this device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PwaSettings userId={user.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your data</CardTitle>
            <CardDescription>Export everything you&apos;ve created.</CardDescription>
          </CardHeader>
          <CardContent>
            <ExportData />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>Signed in as {user.email}</CardDescription>
          </CardHeader>
          <CardContent>
            <AccountSettings />
          </CardContent>
        </Card>
      </div>

      {/* Full width: the lock panel is three cards of its own, and squeezing it
          into the two-column grid above would put an MPIN field next to a theme
          picker, which invites the wrong click. */}
      <section id="security" className="scroll-mt-20 flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Security</h2>
          <p className="text-sm text-muted-foreground">
            Protect Ownspece with an MPIN and fingerprint. Fingerprint can unlock
            it without retyping your MPIN.
          </p>
        </div>
        <AppLockSettings settings={lockSettings} userId={user.id} />
      </section>

      {/* The device's own unlock. Separate from the account lock on purpose:
          these two are about the machine in front of you, not about the
          account, and they are deleted the moment you sign out. */}
      <section id="device-unlock" className="scroll-mt-20 flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">This device</h2>
          <p className="text-sm text-muted-foreground">
            Unlock with your fingerprint. It is faster than typing your MPIN,
            and the key never leaves the device.
          </p>
        </div>
        <DeviceUnlockSettings userId={user.id} />
      </section>
    </div>
  );
}
