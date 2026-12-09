"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAppBadge, useNotificationActions } from "@/hooks/use-notification-actions";
const REFRESH_DEBOUNCE_MS = 350;

/**
 * The bridge between the operating system and the app.
 *
 * Two jobs, both of which are what make an installed app feel like a native
 * one rather than a web page in a window:
 *
 *  - **The action buttons on a notification.** "Done" and "Snooze" on a
 *    reminder alert resolve without opening the app. The service worker cannot
 *    apply them itself — it has no session and cannot call a server action —
 *    so it hands the intent to the page, and this is the page that listens.
 *    An intent raised while the app was closed is parked by the worker and
 *    replayed here on the next launch.
 *
 *  - **The badge on the app icon.** The unread count, drawn by the operating
 *    system on the installed app's icon. Every other app on the phone has one;
 *    this is what stops Ownspece being the odd one out.
 *
 * Mounted outside the app lock on purpose. A person who taps "Done" on a
 * reminder while the app is locked has said what they want, and the workspace
 * behind the lock does not need to be open for it to be applied. What they
 * must not get is the *contents* of the workspace, and nothing here shows any.
 */
export function NotificationBridge({ userId, unreadCount }: { userId: string; unreadCount: number }) {
  const router = useRouter();

  // Keep the inbox, topbar and app badge in sync wherever the user is.
  React.useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), REFRESH_DEBOUNCE_MS);
    };
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}`,
      }, refresh)
      .subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [router, userId]);

  useNotificationActions();
  useAppBadge(unreadCount);

  return null;
}
