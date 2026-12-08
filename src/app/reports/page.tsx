import { AppShell } from "@/components/app-shell";
import { ReportsPage } from "@/components/reports/reports-page";

/** Hisobotlar - kassir faqat o'z smenasini ko'radi (server shuni cheklaydi). */
export default function Page() {
  return (
    <AppShell>
      <ReportsPage />
    </AppShell>
  );
}
