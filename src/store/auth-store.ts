import { create } from "zustand";

import type { UserRole } from "@/generated/prisma/enums";

export type AuthUser = {
  id: string;
  name: string;
  role: UserRole;
};

type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthState = {
  user: AuthUser | null;
  status: AuthStatus;
  /** Oxirgi kirish urinishidagi xato matni. */
  error: string | null;
  /** Login so'rovi ketayotganda true. */
  pending: boolean;

  /** Sahifa ochilganda sessiyani cookie orqali tiklaydi. */
  hydrate: () => Promise<void>;
  login: (pinCode: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
};

/**
 * Faol kassir holati.
 *
 * DIQQAT: bu store faqat interfeys uchun. Haqiqiy ruxsat serverda
 * tekshiriladi - har bir yozuv endpointida `requireUser()` ishlaydi. Shuning
 * uchun bu store'ni brauzerda o'zgartirish hech qanday imtiyoz bermaydi.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: "loading",
  error: null,
  pending: false,

  hydrate: async () => {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });

      if (!response.ok) {
        set({ user: null, status: "anonymous" });
        return;
      }

      const data = (await response.json()) as { user: AuthUser };
      set({ user: data.user, status: "authenticated", error: null });
    } catch {
      set({ user: null, status: "anonymous" });
    }
  },

  login: async (pinCode) => {
    set({ pending: true, error: null });

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pinCode }),
      });

      const data = (await response.json()) as
        | { user: AuthUser }
        | { error: { code: string; message: string } };

      if (!response.ok || !("user" in data)) {
        const message =
          "error" in data ? data.error.message : "Kirish amalga oshmadi";
        set({ pending: false, error: message, user: null, status: "anonymous" });
        return false;
      }

      set({
        user: data.user,
        status: "authenticated",
        pending: false,
        error: null,
      });
      return true;
    } catch {
      set({
        pending: false,
        error: "Serverga ulanib bo'lmadi. Internetni tekshiring.",
      });
      return false;
    }
  },

  logout: async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Cookie serverda o'chmasa ham, interfeysni chiqarib qo'yamiz.
    }
    set({ user: null, status: "anonymous", error: null, pending: false });
  },

  clearError: () => set({ error: null }),
}));

export const isAdmin = (user: AuthUser | null): boolean =>
  user?.role === "ADMIN";

export const roleLabel = (role: UserRole): string =>
  role === "ADMIN" ? "Administrator" : "Kassir";
