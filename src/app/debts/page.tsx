import { AppShell } from "@/components/app-shell";
import { DebtsPage } from "@/components/debts/debts-page";

/** Qarz daftari - kassir ham to'lov qabul qila oladi. */
export default function Page() {
  return (
    <AppShell>
      <DebtsPage />
    </AppShell>
  );
}
