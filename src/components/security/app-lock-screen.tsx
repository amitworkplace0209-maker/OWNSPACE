"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Fingerprint,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  unlockWithMpinAction,
  recordLocalUnlockAction,
  requestMpinResetAction,
  type SecurityState,
} from "@/lib/actions/security";
import {
  saveLocalMpin,
  verifyLocalMpin,
} from "@/lib/security/local-mpin.client";
import {
  hasBiometric,
  hasDevicePin,
  subscribeToDeviceUnlock,
  verifyBiometric,
  verifyDevicePin,
} from "@/lib/security/device-unlock.client";
import { MPIN_MAX } from "@/lib/security/mpin";
import { useNow } from "@/hooks/use-now";
import { cn } from "cn";

type UnlockMode = "mpin" | "device";

/**
 * The lock screen.
 *
 * Reached only when the account has the lock on and this browser has not been
 * unlocked recently. Renders nothing behind it: the point of a lock is that the
 * data behind it never reaches the DOM, so this is a sibling of the app rather
 * than a layer over it.
 *
 * Three ways in, in the order they are offered:
 *
 *  1. **The device's fingerprint.** The machine's own secure hardware, asked
 *     once and remembered. Nothing about it reaches the server: the key is in
 *     the device and the public half never leaves it.
 *  2. **A device PIN.** A number set on this machine, kept here and nowhere
 *     else.
 *  3. **The account MPIN.** The one that travels, that works on any device,
 *     and that is the fallback when the other two are not set up.
 *
 * The native password input uses the device's numeric keyboard on phones and
 * accepts a physical keyboard or number pad on desktop.
 */
export function AppLockScreen({
  userId,
  onUnlocked,
}: {
  userId: string;
  onUnlocked: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<UnlockMode>("mpin");
  const [pin, setPin] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = React.useState<number | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [fingerprinting, setFingerprinting] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");

  /**
   * What this device can offer besides the MPIN.
   *
   * Read through `useSyncExternalStore` rather than state set from an effect:
   * both answers are facts about this browser's storage, which does not exist
   * on the server, so the server snapshot has to be a fixed "no" or hydration
   * fails. The same shape the unlock token uses, and for the same reason.
   */
  const devicePinReady = React.useSyncExternalStore(
    subscribeToDeviceUnlock,
    () => hasDevicePin(userId),
    () => false
  );

  const biometricReady = React.useSyncExternalStore(
    subscribeToDeviceUnlock,
    () => hasBiometric(userId),
    () => false
  );

  /**
   * Whether this device has a fingerprint reader that can be used.
   *
   * The only question here that cannot be answered synchronously, so it is
   * asked once on mount and remembered. A device that has no reader — a
   * desktop, a cheap tablet — simply never shows the button.
   */
  const [biometricUsable, setBiometricUsable] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    void (async () => {
      const usable = await isFingerprintUsable();
      if (!cancelled) setBiometricUsable(usable);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Ticks only while a lockout is actually running, so a screen nobody is
  // locked out of is not waking the browser once a second for a timestamp it
  // never reads. Once per second is enough for a "12:59 remaining" to read as a
  // countdown rather than jumping between whole minutes.
  const now = useNow(lockedUntil === null ? 60_000 : 1_000);
  const locked = lockedUntil !== null && lockedUntil > now;

  // Minutes left, rounded up, because "0 minutes remaining" while one is still
  // counting would tell someone to keep waiting for nothing.
  const minutesLeft = locked
    ? Math.max(1, Math.ceil((lockedUntil - now) / 60_000))
    : null;

  const runFingerprint = React.useCallback(async () => {
    if (fingerprinting) return;
    setFingerprinting(true);
    setError(null);

    const result = await verifyBiometric(userId);
    setFingerprinting(false);

    if (result.ok) {
      onUnlocked();
      return;
    }

    // Cancelling the platform prompt is not a failure: the PIN field is ready
    // for the device's native keyboard. The other outcomes need a different next step.
    if (result.reason === "compromised") {
      setError("Fingerprint unlock was reset after a security check. Use your MPIN.");
    } else if (result.reason === "failed") {
      setError("That did not match. Try again, or use your MPIN.");
    }
  }, [fingerprinting, onUnlocked, userId]);

  /**
   * Ask for the fingerprint as soon as the screen appears.
   *
   * The prompt is the platform's own, and the user has seen it a hundred times
   * on this phone — making them tap a button first is a step, not a
   * convenience. A refusal is not an error: the PIN field is right there.
   */
  const triedFingerprint = React.useRef(false);
  React.useEffect(() => {
    if (!biometricReady || !biometricUsable) return;
    if (triedFingerprint.current) return;
    triedFingerprint.current = true;
    void runFingerprint();
  }, [biometricReady, biometricUsable, runFingerprint]);

  async function submit() {
    if (!pin || checking || locked) return;
    setChecking(true);
    setError(null);

    const outcome =
      mode === "device"
        ? await attemptDeviceUnlock(userId, pin)
        : await attemptUnlock(userId, pin);
    setChecking(false);

    if (outcome.ok) {
      // No "Unlocked" toast. Opening an app is not an event worth announcing —
      // it means the lock did its job, and the app appearing *is* the
      // confirmation. The toast also landed directly on top of the dashboard
      // the user was trying to reach.
      onUnlocked();
      return;
    }

    setError(outcome.error);
    setLockedUntil(outcome.lockedUntil ?? null);
    // Cleared either way: keeping the digits on screen after a failure is how a
    // shoulder-surfer reads them off the lock screen.
    setPin("");
  }

  const canSubmit = pin.length >= 4;

  return (
    <div
      className="fixed inset-0 z-100 flex flex-col items-center justify-center gap-6 overflow-y-auto bg-background px-6 py-10"
      role="dialog"
      aria-modal="true"
      aria-label="Ownspece is locked"
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="size-5" />
        </span>
        <h1 className="text-lg font-semibold tracking-tight">Welcome back</h1>
        <p className="text-sm text-muted-foreground">
          {biometricReady && biometricUsable
            ? "Welcome back to Ownspece. Use your fingerprint or enter your code."
            : mode === "device"
            ? "Enter this device's PIN to continue."
            : "Enter your MPIN to continue."}
        </p>
      </div>

      {/* The fingerprint. Big, because on a phone it is the fastest way in and
          the whole reason the device unlock exists. */}
      {biometricReady && biometricUsable ? (
        <button
          type="button"
          onClick={() => void runFingerprint()}
          disabled={fingerprinting}
          aria-label="Unlock with fingerprint"
          className={cn(
            "flex size-20 items-center justify-center rounded-full border-2 border-primary/30 bg-primary/10 text-primary",
            "transition-all duration-150 hover:border-primary/60 hover:bg-primary/15 active:scale-95",
            "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            "disabled:pointer-events-none disabled:opacity-40"
          )}
        >
          {fingerprinting ? (
            <Loader2 className="size-8 animate-spin" />
          ) : (
            <Fingerprint className="size-8" />
          )}
        </button>
      ) : null}

      {/* The dots. `aria-hidden` because the field below is what a screen reader
          should announce — a row of bullets conveys nothing. */}
      <div aria-hidden="true" className="flex gap-3">
        {Array.from({ length: MPIN_MAX }).map((_, index) => (
          <span
            key={index}
            className={cn(
              "size-3 rounded-full border-2 transition-all duration-150",
              index < pin.length
                ? "scale-110 border-primary bg-primary"
                : "border-muted-foreground/30"
            )}
          />
        ))}
      </div>

      <input
        type="password"
        inputMode="numeric"
        autoComplete="new-password"
        name="device-unlock-code"
        aria-label={mode === "device" ? "Device PIN" : "MPIN"}
        disabled={locked || checking}
        maxLength={MPIN_MAX}
        placeholder={mode === "device" ? "Device PIN" : "Enter MPIN"}
        enterKeyHint="go"
        value={pin}
        onChange={(event) => {
          setError(null);
          setPin(event.target.value.replace(/\D/g, "").slice(0, MPIN_MAX));
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void submit();
          }
        }}
        className="h-12 w-full max-w-xs rounded-lg border border-input bg-background px-3 text-center text-lg tracking-[0.35em] outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-60"
      />

      {error ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-center text-sm text-destructive"
        >
          <AlertTriangle className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}

      {locked ? (
        <div className="flex w-full max-w-xs flex-col items-center gap-3">
          <p className="text-xs text-muted-foreground">
            {minutesLeft !== null
              ? `Too many wrong attempts. Try again in about ${minutesLeft} ${
                  minutesLeft === 1 ? "minute" : "minutes"
                }.`
              : "Too many wrong attempts. Forgotten it? Reset it with your email."}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setResetting(true)}
          >
            Reset my MPIN
          </Button>
        </div>
      ) : (
        <Button className="w-full max-w-xs" onClick={() => void submit()} disabled={!canSubmit || checking}>
          {checking ? <Loader2 className="animate-spin" /> : null}
          Unlock
        </Button>
      )}

      {/* The other ways in. Only shown when they exist — a link to a device PIN
          that was never set up is a dead end. */}
      {!locked && (devicePinReady || mode === "device") ? (
        <button
          type="button"
          onClick={() => {
            setMode(mode === "device" ? "mpin" : "device");
            setPin("");
            setError(null);
          }}
          className={cn(
            "inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4",
            "transition-colors hover:text-foreground hover:underline"
          )}
        >
          <ShieldCheck aria-hidden="true" className="size-3.5" />
          {mode === "device" ? "Use my MPIN instead" : "Use this device's PIN instead"}
        </button>
      ) : null}

      {resetting ? (
        <div className="flex w-full max-w-xs flex-col items-end gap-2">
          <label htmlFor="reset-mpin-email" className="text-xs text-muted-foreground">
            Send a reset link to your email?
          </label>
          <input
            id="reset-mpin-email"
            type="email"
            value={resetEmail}
            onChange={(event) => setResetEmail(event.target.value)}
            placeholder="you@example.com"
            className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring"
          />
          <div className="flex w-full gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => setResetting(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="flex-1"
              disabled={!resetEmail.trim()}
              onClick={async () => {
                const result = await requestMpinResetAction(resetEmail);
                if (result.error) toast.error(result.error);
                else {
                  toast.success(result.success);
                  setResetting(false);
                }
                router.refresh();
              }}
            >
              Send reset link
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export type UnlockAttempt =
  | { ok: true }
  | { ok: false; error: string; lockedUntil?: number | null };

/**
 * One MPIN check, whichever device can answer it.
 *
 * Three outcomes, not two, and the middle one is the reason this is a function
 * rather than three lines inline:
 *
 * 1. **This device holds the hash** → verify locally. Correct PIN: the app
 *    opens with no network at all, and the server is told afterwards so its
 *    lockout counter and `last_unlocked_at` stay honest. Wrong PIN: fall
 *    through to the server anyway, so a device that has been locked out still
 *    gets locked out.
 * 2. **This device does not** → the server decides. New phone, cleared storage,
 *    private browsing. The typed PIN is then copied to this device, so the
 *    *next* unlock is a local one and the device stops needing a connection.
 * 3. **The server is unreachable and there is no local copy** → say so plainly.
 *    Reporting a wrong MPIN for a network failure locks a user out of their own
 *    workspace over a dead connection.
 */
export async function attemptUnlock(userId: string, pin: string): Promise<UnlockAttempt> {
  const local = await verifyLocalMpin(userId, pin).catch(() => false as boolean | null);

  if (local === true) {
    // Fire and forget. The app is already unlocked; a failure here only costs
    // an accurate `last_unlocked_at`, and surfacing it would be noise.
    void recordLocalUnlockAction().catch(() => {});
    return { ok: true };
  }

  let result: SecurityState;
  try {
    result = (await unlockWithMpinAction(pin)) as SecurityState;
  } catch {
    return {
      ok: false,
      error:
        local === null
          ? "Cannot reach the server, and no MPIN is stored on this device yet. Connect once while online to set it up."
          : "Cannot reach the server. Check your connection and try again.",
    };
  }

  if (result.success) {
    // Best-effort: this is what makes the next unlock work offline, and it is
    // not worth failing an unlock that already succeeded.
    void saveLocalMpin(userId, pin).catch(() => false);
    return { ok: true };
  }

  return {
    ok: false,
    error: result.error ?? "That MPIN is not right.",
    lockedUntil: result.lockedUntil ?? null,
  };
}

/**
 * One device-PIN check.
 *
 * Entirely local: the device PIN never leaves this machine, so there is no
 * server to ask and nothing to record. A wrong PIN is simply wrong.
 */
export async function attemptDeviceUnlock(
  userId: string,
  pin: string
): Promise<UnlockAttempt> {
  const result = await verifyDevicePin(userId, pin).catch(() => false as boolean | null);

  if (result === true) return { ok: true };
  if (result === null) {
    return { ok: false, error: "This device has no PIN set up." };
  }

  return { ok: false, error: "That is not this device's PIN." };
}

/**
 * Whether this device can do a fingerprint right now.
 *
 * Both the browser's support and the device's hardware have to say yes, and
 * the second one can only be asked asynchronously.
 */
async function isFingerprintUsable(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!window.isSecureContext) return false;
  if (!("PublicKeyCredential" in window)) return false;

  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Shown while the lock state is being read, before anything else renders. */
export function AppLockChecking() {
  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-background">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
}
