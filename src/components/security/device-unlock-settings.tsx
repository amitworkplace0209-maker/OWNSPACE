"use client";

import * as React from "react";
import { toast } from "sonner";
import { Fingerprint, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  clearBiometric,
  enrolBiometric,
  hasBiometric,
  isBiometricSupported,
  subscribeToDeviceUnlock,
} from "@/lib/security/device-unlock.client";
import { cn } from "cn";

/**
 * The device's own unlock.
 *
 * One setting, and it is about *this machine* rather than the account: the
 * device's fingerprint (or face) through its secure hardware. The private key
 * never leaves the device and the server is not involved at any point, so there
 * is nothing here that could be stolen from a database.
 *
 * It sits *in front of* the account MPIN rather than replacing it: the MPIN is
 * what signs in and what the lock falls back to, and this is the fast way back
 * in on the machine you are already holding.
 */
export function DeviceUnlockSettings({ userId }: { userId: string }) {
  const [biometricBusy, setBiometricBusy] = React.useState(false);
  const [supported, setSupported] = React.useState<boolean | null>(null);

  /**
   * What this device already has.
   *
   * Read through `useSyncExternalStore`, because the answer is a fact about
   * this browser's storage and the server does not have it. The server snapshot
   * is a fixed "no", so the first paint agrees with the server's.
   */
  const biometricReady = React.useSyncExternalStore(
    subscribeToDeviceUnlock,
    () => hasBiometric(userId),
    () => false
  );

  /**
   * Whether this device has a fingerprint reader that can be used.
   *
   * The one question here that cannot be answered synchronously, so it is
   * asked once and remembered. Until the answer arrives the row says
   * "checking" rather than pretending the device has no reader.
   */
  React.useEffect(() => {
    let cancelled = false;

    void (async () => {
      const usable = await isBiometricSupported();
      if (!cancelled) setSupported(usable);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function toggleBiometric() {
    if (biometricBusy) return;
    setBiometricBusy(true);

    if (biometricReady) {
      clearBiometric(userId);
      setBiometricBusy(false);
      toast.success("Fingerprint unlock turned off on this device.");
      return;
    }

    const result = await enrolBiometric(userId);
    setBiometricBusy(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success("Fingerprint unlock is on for this device.");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Fingerprint className="size-4 text-muted-foreground" />
          Fingerprint
        </CardTitle>
        <CardDescription>
          Unlock Ownspece with this device&apos;s fingerprint or face. The key
          stays in the device&apos;s secure hardware — Ownspece never sees it
          and the server is not involved.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <ShieldCheck
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0",
              biometricReady ? "text-success" : "text-muted-foreground"
            )}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {biometricReady
                ? "Fingerprint unlock is on"
                : supported === false
                  ? "This device has no usable reader"
                  : supported === null
                    ? "Checking this device…"
                    : "Fingerprint unlock is off"}
            </p>
            <p className="text-xs text-muted-foreground">
              {biometricReady
                ? "The lock screen will offer your fingerprint first."
                : supported === false
                  ? "A desktop without a reader, or a browser that does not allow it, cannot use this."
                  : "Turn it on and the lock screen will ask your device the moment it opens."}
            </p>
          </div>
          <Button
            variant={biometricReady ? "outline" : "default"}
            size="sm"
            disabled={biometricBusy || supported === false}
            onClick={() => void toggleBiometric()}
          >
            {biometricBusy ? "Working…" : biometricReady ? "Turn off" : "Turn on"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
