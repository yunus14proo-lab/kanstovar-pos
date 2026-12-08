import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Yunu POS brend belgisi.
 *
 * Logo - tayyor rasm `public/yunu-pos-logo.png` (411x211), so'z belgisi +
 * "@yunus.tma" bilan. Faqat kirish ekranida ishlatiladi; yuqori menyuda
 * logo yo'q (u yerda faqat do'kon nomi), kassadagi blok esa SVG
 * (`yunu-wordmark.tsx`).
 *
 * Rasm foni qora (shaffof emas), shuning uchun u har doim to'q yuza
 * sifatida, yumaloq burchaklar bilan ko'rsatiladi.
 */

export const INSTAGRAM_URL = "https://instagram.com/yunus.tma";

type YunuLogoProps = {
  /** Balandlik uchun Tailwind klassi, masalan "h-28 sm:h-36". */
  className?: string;
  /** Kirish ekranida birinchi bo'lib ko'rinadi - oldindan yuklanadi. */
  priority?: boolean;
};

/**
 * To'liq logo ("@yunus.tma" bilan). Bosilganda Instagram ochiladi -
 * handle rasmning o'zida bo'lgani uchun butun belgi havola qilingan.
 */
export function YunuLogo({ className, priority }: YunuLogoProps) {
  return (
    <Link
      href={INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Yunu POS - @yunus.tma (Instagram)"
      className="inline-block rounded-xl ring-1 ring-white/10 transition hover:ring-white/35 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
    >
      <Image
        src="/yunu-pos-logo.png"
        alt="Yunu POS"
        width={411}
        height={211}
        priority={priority}
        className={cn("w-auto rounded-xl", className ?? "h-28 sm:h-36")}
      />
    </Link>
  );
}
