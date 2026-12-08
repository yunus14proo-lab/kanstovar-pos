"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Mavzu (Den / Noch / Avto) provayderi.
 *
 * `next-themes` tanlovni `localStorage` da saqlaydi, `<html>` ga `dark`
 * klassini qo'yadi va "Avto" rejimida `prefers-color-scheme` o'zgarishini
 * kuzatib boradi. Shuningdek sahifa yuklanishidan oldin ishlaydigan kichik
 * skript qo'shadi - shuning uchun to'q rejimda oq "chaqnash" bo'lmaydi.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="yunu-pos-theme"
      // Rejim almashganda ranglar "oqib" o'tmasin - kassada tez va tiniq.
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
