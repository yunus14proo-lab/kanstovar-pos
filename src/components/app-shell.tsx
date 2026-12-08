"use client";

import {
  BarChart3,
  Handshake,
  LoaderCircle,
  LogOut,
  Package,
  ScanBarcode,
  Settings as SettingsIcon,
  ShieldAlert,
  UserRound,
  UserRoundCog,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { PinLogin } from "@/components/pin-login";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { UserRole } from "@/generated/prisma/enums";
import { IS_DEMO } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { roleLabel, useAuthStore } from "@/store/auth-store";
import { useSettingsStore } from "@/store/settings-store";

type NavItem = {
  href: string;
  label: string;
  /** Telefondagi pastki menyu uchun qisqa nom. */
  short: string;
  icon: typeof ScanBarcode;
  roles: UserRole[];
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Kassa",
    short: "Kassa",
    icon: ScanBarcode,
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/inventory",
    label: "Tovarlar va Ombor",
    short: "Ombor",
    icon: Package,
    roles: ["ADMIN"],
  },
  {
    href: "/debts",
    label: "Qarz daftari",
    short: "Qarz",
    icon: Handshake,
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/reports",
    label: "Hisobotlar",
    short: "Hisobot",
    icon: BarChart3,
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/settings",
    label: "Sozlamalar",
    short: "Sozlama",
    icon: SettingsIcon,
    roles: ["ADMIN"],
  },
];

function isActive(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

type AppShellProps = {
  children: ReactNode;
  /** Sahifa faqat shu rol uchun bo'lsa. */
  requiredRole?: UserRole;
  /** Yuqori panelning o'ng tomoniga qo'shimcha (masalan skaner holati). */
  toolbar?: ReactNode;
};

/**
 * Barcha sahifalar uchun umumiy qobiq: sessiyani tiklaydi, kirmagan bo'lsa
 * PIN ekranini ko'rsatadi, kirgandan keyin navigatsiya bilan o'raydi.
 *
 * DIQQAT: bu yerdagi rol tekshiruvi faqat INTERFEYS uchun. Haqiqiy cheklov
 * serverda (`requireAdmin()` har bir tegishli endpointda) - brauzerda
 * store'ni o'zgartirish bilan hech qanday imtiyoz olinmaydi.
 */
export function AppShell({ children, requiredRole, toolbar }: AppShellProps) {
  const status = useAuthStore((state) => state.status);
  const hydrate = useAuthStore((state) => state.hydrate);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const loadSettings = useSettingsStore((state) => state.load);
  const storeName = useSettingsStore((state) => state.settings?.storeName);

  const pathname = usePathname();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (status === "authenticated") void loadSettings();
  }, [loadSettings, status]);

  if (status === "loading") {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center">
        <LoaderCircle className="text-muted-foreground size-8 animate-spin" />
      </div>
    );
  }

  if (status === "anonymous" || !user) {
    return <PinLogin />;
  }

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(user.role),
  );

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {IS_DEMO ? (
        <div
          role="note"
          className="bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200 print:hidden"
        >
          DEMO · bu sinov versiyasi, ma&apos;lumotlar har kecha asl holiga
          qaytadi
        </div>
      ) : null}

      <header className="bg-background sticky top-0 z-30 border-b print:hidden">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
          {/* Do'kon nomi (Sozlamalardagi "Do'kon nomi" maydonidan).
              Telefonda ostida kim kirgani ham chiqadi - o'ng tomondagi
              ism va rol yorlig'i u yerda sig'maydi. */}
          <span className="min-w-0 flex-1 md:max-w-56 md:flex-none md:shrink-0">
            <span className="block truncate font-semibold">
              {storeName ?? ""}
            </span>
            <span className="text-muted-foreground block truncate text-xs md:hidden">
              {/* Ism rol nomi bilan bir xil bo'lsa ("Administrator"), ikki
                  marta yozilmaydi. */}
              {user.name === roleLabel(user.role)
                ? user.name
                : `${user.name} · ${roleLabel(user.role)}`}
            </span>
          </span>

          {/* Kompyuterdagi menyu. Telefonda o'rniga pastki menyu chiqadi. */}
          <nav className="hidden gap-1 overflow-x-auto md:flex">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, pathname);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ms-auto flex shrink-0 items-center gap-2">
            {toolbar}

            <ThemeToggle />

            <Separator orientation="vertical" className="hidden !h-6 md:block" />

            <span className="hidden items-center gap-2 text-sm md:flex">
              {user.role === "ADMIN" ? (
                <UserRoundCog className="text-muted-foreground size-4" />
              ) : (
                <UserRound className="text-muted-foreground size-4" />
              )}
              <span className="font-medium">{user.name}</span>
              <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                {roleLabel(user.role)}
              </Badge>
            </span>

            <Button
              variant="outline"
              size="sm"
              onClick={() => void logout()}
              title="Foydalanuvchini almashtirish yoki chiqish"
              aria-label="Foydalanuvchini almashtirish yoki chiqish"
              className="max-md:size-9"
            >
              <LogOut className="size-4" />
              <span className="hidden md:inline">Almashtirish</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Telefonda pastki menyu ostida kontent qolib ketmasligi uchun joy */}
      <main className="flex flex-1 flex-col max-md:pb-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom))]">
        {requiredRole && user.role !== requiredRole ? (
          <AccessDenied requiredRole={requiredRole} />
        ) : (
          children
        )}
      </main>

      <MobileNav items={visibleItems} pathname={pathname} />
    </div>
  );
}

/**
 * Telefondagi pastki menyu (md dan kichik ekranda).
 *
 * Yuqori menyuda 5 bo'limdan faqat 2-3 tasi sig'ar edi, qolganlari yon
 * tomonga surib topilardi. Pastda hammasi bir qarashda ko'rinadi va bosh
 * barmoq yetadigan joyda turadi.
 */
function MobileNav({
  items,
  pathname,
}: {
  items: NavItem[];
  pathname: string;
}) {
  return (
    <nav
      aria-label="Bo'limlar"
      className="bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur md:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, pathname);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-[var(--mobile-nav-h)] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="bg-primary absolute inset-x-5 top-0 h-0.5 rounded-full"
                  />
                ) : null}
                <Icon className="size-5" />
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function AccessDenied({ requiredRole }: { requiredRole: UserRole }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-sm space-y-3 text-center">
        <ShieldAlert className="text-muted-foreground mx-auto size-10" />
        <h1 className="text-lg font-semibold">Bu bo&apos;lim sizga ochiq emas</h1>
        <p className="text-muted-foreground text-sm">
          Bu sahifa faqat {roleLabel(requiredRole).toLowerCase()} uchun.
          Kerak bo&apos;lsa, administrator PIN-kodi bilan kiring.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Kassaga qaytish</Link>
        </Button>
      </div>
    </div>
  );
}
