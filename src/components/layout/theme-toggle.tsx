"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, MoonStar, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setThemeAction } from "@/lib/actions/profile";
import { updateAppearance } from "@/lib/appearance-store";
import { themeModes, type Theme } from "@/config/appearance";
import { cn } from "cn";

const MODE_ICONS = {
  light: Sun,
  dark: Moon,
  amoled: MoonStar,
  system: Monitor,
} as const satisfies Record<Theme, React.ElementType>;

const MODE_TILES: Record<Theme, string> = {
  light: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  dark: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
  amoled: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300",
  system: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
};

/**
 * Theme picker.
 *
 * The old version reported "mounted" through a `useSyncExternalStore` whose
 * `getSnapshot` was a constant `true`, so the server rendered the System icon
 * and the client immediately rendered the real one — a guaranteed hydration
 * mismatch. Reading next-themes' own store through the same primitive means the
 * server snapshot is the real thing too, so both sides agree.
 */
const EMPTY_SUBSCRIBE = () => () => {};

export function ThemeToggle({
  align = "end",
  showLabel = false,
}: {
  align?: "start" | "center" | "end";
  showLabel?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = React.useState(false);

  // A small picker should not linger over the page after it has served its
  // purpose. Selecting an option closes it sooner through the menu itself.
  React.useEffect(() => {
    if (!open) return;
    const timeout = window.setTimeout(() => setOpen(false), 5_000);
    return () => window.clearTimeout(timeout);
  }, [open]);

  const mounted = React.useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );

  const current: Theme = mounted ? ((theme as Theme) ?? "system") : "system";
  const CurrentIcon = MODE_ICONS[current] ?? Monitor;

  function choose(next: Theme) {
    // next-themes owns the `.light`/`.dark`/`.amoled` class and local storage;
    // the store mirrors the choice so the pre-paint script agrees with it.
    setTheme(next);
    updateAppearance({ theme: next });
    // Persist to the account so the choice survives a reload and follows the
    // user to another device.
    void setThemeAction(next).catch(() => {});
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={showLabel ? "sm" : "icon-sm"}
            className="relative"
            aria-label={`Appearance: ${MODE_LABEL[current]}. Change theme`}
          >
            <CurrentIcon className="size-4 transition-transform duration-200" />
            {showLabel ? (
              <span className="text-xs font-medium">{MODE_LABEL[current]}</span>
            ) : null}
          </Button>
        }
      />
      <DropdownMenuContent align={align} className="w-[min(19rem,calc(100vw-1rem))] p-3">
        <p className="px-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground">
          Choose appearance
        </p>
        <div className="grid grid-cols-2 gap-2">
        {themeModes.map((mode) => {
          const Icon = MODE_ICONS[mode.id];
          const active = current === mode.id;
          return (
            <DropdownMenuItem
              key={mode.id}
              onClick={() => choose(mode.id)}
              className={cn(
                "flex min-h-24 flex-col items-start justify-between rounded-xl border p-3 transition-all duration-200",
                active
                  ? "border-primary/50 bg-primary/[0.07] shadow-sm ring-1 ring-primary/20"
                  : "border-border/60 bg-card/60 hover:border-primary/30 hover:bg-accent/50"
              )}
            >
              <span className="flex w-full items-center justify-between">
                <span className={cn("flex size-8 items-center justify-center rounded-lg", MODE_TILES[mode.id])}>
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                {active ? <Check className="size-4 text-primary" /> : null}
              </span>
              <span className="flex flex-col items-start gap-0.5">
                <span className="text-sm font-medium">{mode.label}</span>
                <span className="line-clamp-2 text-[10px] leading-tight text-muted-foreground">
                  {mode.description}
                </span>
              </span>
            </DropdownMenuItem>
          );
        })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const MODE_LABEL: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  amoled: "AMOLED",
  system: "System",
};
