import { AppShell } from "@/components/app-shell";
import { InventoryPage } from "@/components/inventory/inventory-page";

/** Tovarlar va ombor - faqat ADMIN uchun. */
export default function Page() {
  return (
    <AppShell requiredRole="ADMIN">
      <InventoryPage />
    </AppShell>
  );
}
