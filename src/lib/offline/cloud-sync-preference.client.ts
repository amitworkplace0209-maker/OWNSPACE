"use client";

const PREFIX = "ownspece:cloud-sync:v1:";

function key(userId: string): string {
  return `${PREFIX}${userId}`;
}

/** Offline edits sync by default, preserving the existing app behavior. */
export function isCloudSyncEnabled(userId: string): boolean {
  try {
    return window.localStorage.getItem(key(userId)) !== "off";
  } catch {
    return true;
  }
}

export function setCloudSyncEnabled(userId: string, enabled: boolean): void {
  try {
    if (enabled) window.localStorage.removeItem(key(userId));
    else window.localStorage.setItem(key(userId), "off");
    window.dispatchEvent(new CustomEvent("ownspece:cloud-sync-preference", { detail: { userId, enabled } }));
  } catch {
    // A blocked preference store must not break offline edits.
  }
}
