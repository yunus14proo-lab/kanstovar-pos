"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

const MODES = [
  { value: "light", label: "Den", title: "Kunduzgi (yorug')", icon: Sun },
  { value: "dark", label: "Noch", title: "Tungi (to'q)", icon: Moon },
  { value: "system", label: "Avto", title: "Avto (tizim mavzusi)", icon: Monitor },
] as const;

/**
 * Server tomonda `false`, brauzerda `true`. `useState` + `useEffect` o'rniga
 * shuni ishlatamiz: effect ichida setState chaqirilmaydi va gidratatsiya
 * nomuvofiqligi bo'lmaydi.
 */
function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** Den / Noch / Avto almashtirgich. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  return (
    <div
      role="group"
      aria-label="Ko'rinish rejimi"
      className={cn(
        "bg-muted/60 inline-flex items-center gap-0.5 rounded-md border p-0.5",
        className,
      )}
    >
      {MODES.map((mode) => {
        const Icon = mode.icon;
        // Gidratatsiyagacha hech biri faol ko'rsatilmaydi.
        const active = mounted && theme === mode.value;

        return (
          <button
            key={mode.value}
            type="button"
            title={mode.title}
            aria-label={mode.title}
            aria-pressed={active}
            onClick={() => setTheme(mode.value)}
            className={cn(
              // Telefonda barmoq uchun kattaroq (36px), kompyuterda ixcham.
              "inline-flex h-9 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors md:h-7 md:px-2",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            <span className="hidden lg:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
