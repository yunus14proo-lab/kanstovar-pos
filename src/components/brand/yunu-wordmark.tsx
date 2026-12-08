"use client";

import Link from "next/link";
import { useId } from "react";

import { INSTAGRAM_URL } from "@/components/brand/yunu-logo";
import { cn } from "@/lib/utils";

/**
 * Yunu POS brend bloki - rasm emas, sahifaning o'z elementi (SVG + matn).
 *
 * - Fon shaffof: atrofidagi panel rangini oladi.
 * - "Yunu" va "PO" `currentColor` bilan bo'yaladi, ya'ni `text-foreground`
 *   dan olinadi. Shuning uchun "Den" rejimida to'q, "Noch" rejimida och
 *   bo'ladi va "Avto" da joriy mavzuga o'zi moslashadi - alohida mantiq yo'q.
 * - "S" har doim o'z rangida: ko'kdan firuzaga o'tuvchi gradient, diagonal
 *   chiziqlar orasidan fon ko'rinib turadi (asl logotipdagidek).
 *
 * Matn kengligi `textLength` bilan qat'iy belgilangan: shrift yuklanmay
 * qolsa ham (zaxira shrift) harflar bir-birining ustiga chiqmaydi.
 */

const FONT_FAMILY = "var(--font-geist-sans), system-ui, sans-serif";

/**
 * "S" gradienti - asl logotipdagi ranglar: yuqori-chapda firuza,
 * pastki-o'ngga qarab to'q ko'kka o'tadi.
 */
const S_GRADIENT = [
  { offset: "0%", color: "#2ee6f2" },
  { offset: "50%", color: "#1e8fff" },
  { offset: "100%", color: "#1d3fe0" },
] as const;

export function YunuWordmark({ className }: { className?: string }) {
  // Bir sahifada bir nechta nusxa bo'lsa ham SVG id lari to'qnashmasin.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gradientId = `${uid}-grad`;
  const stripesId = `${uid}-stripes`;
  const maskId = `${uid}-mask`;
  const clipId = `${uid}-clip`;

  return (
    <svg
      viewBox="0 0 200 86"
      role="img"
      aria-label="Yunu POS"
      className={cn("text-foreground h-auto", className)}
      style={{ fontFamily: FONT_FAMILY }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          {S_GRADIENT.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
          ))}
        </linearGradient>

        {/* Diagonal chiziqlar ("\" yo'nalishda, asl logotipdagidek):
            oq - ko'rinadi, oraliq - shaffof */}
        <pattern
          id={stripesId}
          width="5.2"
          height="5.2"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-50)"
        >
          <rect width="3.3" height="5.2" fill="white" />
        </pattern>

        <mask id={maskId} maskUnits="userSpaceOnUse">
          <rect x="120" y="0" width="80" height="86" fill={`url(#${stripesId})`} />
        </mask>

        <clipPath id={clipId}>
          <text
            x="131"
            y="82"
            fontSize="104"
            fontWeight="800"
            textLength="65"
            lengthAdjust="spacingAndGlyphs"
          >
            S
          </text>
        </clipPath>
      </defs>

      {/* Yuqori qator */}
      <text
        x="4"
        y="40"
        fontSize="46"
        fontWeight="800"
        textLength="122"
        lengthAdjust="spacingAndGlyphs"
        fill="currentColor"
      >
        Yunu
      </text>

      {/* Pastki qator - biroz o'ngga surilgan */}
      <text
        x="58"
        y="81"
        fontSize="46"
        fontWeight="800"
        textLength="68"
        lengthAdjust="spacingAndGlyphs"
        fill="currentColor"
      >
        PO
      </text>

      {/* Ikkala qatorni qoplab turuvchi chiziqli gradient S */}
      <rect
        x="120"
        y="0"
        width="80"
        height="86"
        fill={`url(#${gradientId})`}
        clipPath={`url(#${clipId})`}
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}

/**
 * Kassa panelidagi brend bloki: belgi va ostida "@yunus.tma" havolasi.
 *
 * Faqat "@yunus.tma" havola qilingan, butun blok emas: blok "Sotish"
 * tugmasining tagida turadi va sensorli ekranda tasodifan tegib ketib
 * Instagram ochilib qolmasligi kerak.
 */
export function YunuBrandBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex select-none flex-col items-center gap-1.5 print:hidden",
        className,
      )}
    >
      <YunuWordmark className="w-36" />

      <Link
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded px-1 text-xs tracking-wide transition-colors focus-visible:outline-2"
      >
        <span
          aria-hidden
          className="h-px w-8"
          style={{
            background: `linear-gradient(90deg, transparent, ${S_GRADIENT[1].color})`,
          }}
        />
        @yunus.tma
        <span
          aria-hidden
          className="h-px w-8"
          style={{
            background: `linear-gradient(90deg, ${S_GRADIENT[0].color}, transparent)`,
          }}
        />
      </Link>
    </div>
  );
}
