import type { Metadata, Viewport } from "next";
// Shriftlar `geist` paketi ichidan olinadi (next/font/local) - build ham,
// ishlash ham internet talab qilmaydi.
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";

import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

export const metadata: Metadata = {
  title: "Yunu POS",
  description: "Yunu POS - kassa va ombor boshqaruv tizimi",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Kassa planshetida tasodifiy zoom bo'lmasligi uchun.
  maximumScale: 1,
  // iPhone'da sahifa ekranning chetigacha chiziladi; pastki menyu esa
  // `env(safe-area-inset-bottom)` bilan "home" chizig'idan yuqorida turadi.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning - next-themes <html> ga klass qo'shadi,
    // shuning uchun server va brauzer belgilari farq qilishi normal.
    <html
      lang="uz"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="bg-muted/40 flex min-h-full flex-col">
        <ThemeProvider>
          {children}
          <Toaster position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
