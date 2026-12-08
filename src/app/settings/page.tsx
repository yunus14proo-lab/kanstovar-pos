import { AppShell } from "@/components/app-shell";
import { SettingsPage } from "@/components/settings/settings-page";

/** Do'kon sozlamalari - faqat ADMIN uchun. */
export default function Page() {
  return (
    <AppShell requiredRole="ADMIN">
      <SettingsPage />
    </AppShell>
  );
}
