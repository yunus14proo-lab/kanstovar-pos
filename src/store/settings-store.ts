import { create } from "zustand";

import { apiFetch } from "@/lib/api-client";
import type { StoreSettingsDto } from "@/lib/serializers";

type SettingsState = {
  settings: StoreSettingsDto | null;
  loading: boolean;
  load: (force?: boolean) => Promise<void>;
  setSettings: (settings: StoreSettingsDto) => void;
};

/**
 * Do'kon sozlamalari (nom, valyuta, chek matni, chek kengligi).
 * Bir marta yuklanadi va barcha sahifalar shundan foydalanadi.
 */
export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  loading: false,

  load: async (force = false) => {
    if (get().loading) return;
    if (get().settings !== null && !force) return;

    set({ loading: true });
    try {
      const settings = await apiFetch<StoreSettingsDto>("/api/settings");
      set({ settings, loading: false });
    } catch {
      // Sozlamalar yuklanmasa, standart qiymatlar bilan ishlayveramiz.
      set({ loading: false });
    }
  },

  setSettings: (settings) => set({ settings }),
}));

/** Valyuta belgisi - sozlama yuklanmagan bo'lsa ham xavfsiz standart. */
export const useCurrency = (): string =>
  useSettingsStore((state) => state.settings?.currency ?? "so'm");
