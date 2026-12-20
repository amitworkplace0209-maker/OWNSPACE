import "server-only";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { friendlyError } from "@/lib/actions/helpers";
import { createNotification } from "@/lib/activity";
import { fireTime, nextOccurrence } from "@/lib/reminder-logic";
import { sendPushToUser } from "@/lib/push/send";
import type { ReminderRepeat } from "@/types";

/**
 * The due-reminder sweep, shared by the signed-in server action and the cron
 * route. Both need exactly the same rules: a reminder fires once per occurrence,
 * honours its channels, and moves forward only after it has fired.
 */
export const DUE_REMINDER_HORIZON_MS = 30 * 24 * 60 * 60_000;

type DueReminder = {
  id: string;
  title: string | null;
  description: string | null;
  project_id: string | null;
  remind_at: string;
  snoozed_until: string | null;
  status: string;
  priority: string | null;
  is_enabled: boolean;
  advance_minutes: number | null;
  repeat_rule: string | null;
  repeat_interval: number | null;
  repeat_until: string | null;
  repeat_days: number[] | string[] | null;
  notification_channels: string[] | null;
};

export type DueSweepResult = { error?: string; count: number };

export async function processDueRemindersForUser({
  supabase,
  userId,
  now = new Date(),
}: {
  supabase: SupabaseClient;
  userId: string;
  now?: Date;
}): Promise<DueSweepResult> {
  const horizon = new Date(now.getTime() + DUE_REMINDER_HORIZON_MS).toISOString();

  const columns =
    "id, title, description, project_id, remind_at, snoozed_until, status, priority, is_enabled, advance_minutes, repeat_rule, repeat_interval, repeat_until, repeat_days, notification_channels";

  // Two reads rather than one, because the two kinds are due by different
  // clocks: a pending reminder by its own time (within the horizon, so a
  // repeating one can be moved forward), a snoozed one by the snooze target the
  // user chose. A single query would need an OR over both columns, and the
  // snoozed row would still be filtered out by the horizon on `remind_at`.
  const [{ data: pendingRows, error: fetchErr }, { data: snoozedRows }] = await Promise.all([
    supabase
      .from("reminders")
      .select(columns)
      .eq("user_id", userId)
      .eq("status", "pending")
      .eq("is_enabled", true)
      .lte("remind_at", horizon)
      .order("remind_at", { ascending: true })
      .limit(200),
    // Without this, a snoozed reminder only ever fired while the app was open:
    // the client scheduler knows about Snoozed, the server sweep did not.
    supabase
      .from("reminders")
      .select(columns)
      .eq("user_id", userId)
      .eq("status", "snoozed")
      .eq("is_enabled", true)
      .lte("snoozed_until", now.toISOString())
      .order("snoozed_until", { ascending: true })
      .limit(200),
  ]);

  if (fetchErr) {
    return { error: friendlyError(fetchErr, "Could not fetch reminders."), count: 0 };
  }

  const candidates = [...(pendingRows ?? []), ...(snoozedRows ?? [])];
  let fired = 0;

  for (const row of candidates) {
    const reminder = row as DueReminder;

    // A snoozed reminder fires at the time the user picked, not at the
    // original schedule it was snoozed from.
    const dueAt =
      reminder.status === "snoozed"
        ? new Date(reminder.snoozed_until ?? "")
        : fireTime({
            remind_at: reminder.remind_at,
            advance_minutes: reminder.advance_minutes ?? 0,
          });

    if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() > now.getTime()) {
      continue;
    }

    const channels = reminder.notification_channels ?? [];
    const wantsInApp = channels.length === 0 || channels.includes("in_app");
    const wantsPush =
      channels.length === 0 ||
      channels.includes("browser") ||
      channels.includes("push");

    if (wantsInApp) {
      await createNotification(
        {
          userId,
          type: "reminder",
          title: reminder.title ?? "Reminder",
          body: reminder.description ?? null,
        },
        supabase
      );
    }

    if (wantsPush) {
      await pushDueReminder({
        supabase,
        userId,
        payload: {
          title: reminder.title ?? "Reminder",
          body: reminder.description ?? null,
          tag: `reminder-${reminder.id}`,
          url: reminder.project_id
            ? `/projects/${reminder.project_id}/reminders`
            : "/reminders",
          type: "reminder",
          entityId: reminder.id,
          renotify: true,
          actions: [
            { action: "complete", title: "Done" },
            { action: "snooze", title: "Snooze 10m" },
          ],
        },
      });
    }

    const repeat = {
      repeat_rule: (reminder.repeat_rule ?? "none") as ReminderRepeat,
      repeat_interval: reminder.repeat_interval,
      repeat_until: reminder.repeat_until,
      repeat_days: Array.isArray(reminder.repeat_days)
        ? reminder.repeat_days.map(Number).filter(Number.isInteger)
        : undefined,
    };

    // Skip occurrences that came and went while nobody was looking. Without
    // this, a daily reminder after a week away fires once per sweep until it
    // catches up, and a snoozed one fires again immediately on the next sweep
    // because its original date is already in the past.
    let next = nextOccurrence(reminder.remind_at, repeat);
    for (let guard = 0; next && new Date(next).getTime() <= now.getTime() && guard < 500; guard += 1) {
      next = nextOccurrence(next, repeat);
    }

    if (next) {
      await supabase
        .from("reminders")
        .update({ status: "pending", remind_at: next, snoozed_until: null })
        .eq("user_id", userId)
        .eq("id", reminder.id);
    } else {
      await supabase
        .from("reminders")
        .update({ status: "triggered", snoozed_until: null })
        .eq("user_id", userId)
        .eq("id", reminder.id);
    }

    fired += 1;
  }

  revalidatePath("/reminders");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/activity");

  return { count: fired };
}

async function pushDueReminder({
  supabase,
  userId,
  payload,
}: {
  supabase: SupabaseClient;
  userId: string;
  payload: {
    title: string;
    body?: string | null;
    tag?: string;
    url?: string;
    type?: string;
    entityId?: string;
    renotify?: boolean;
    actions?: Array<{ action: string; title: string }>;
  };
}): Promise<void> {
  try {
    const { data } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", userId);

    const subscriptions = (data ?? []) as Array<{
      id: string;
      endpoint: string;
      p256dh: string;
      auth: string;
    }>;
    if (subscriptions.length === 0) return;

    const { dead } = await sendPushToUser(subscriptions, payload);
    if (dead.length > 0) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", userId)
        .in("id", dead);
    }
  } catch {
    // Push is an enhancement: one bad device must never stop the sweep.
  }
}
