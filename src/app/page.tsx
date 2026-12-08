import { AppShell } from "@/components/app-shell";
import { PosScreen } from "@/components/pos/pos-screen";

/**
 * Kassa ekrani.
 *
 * Sahifaning o'zi server komponenti bo'lib qoladi va hech qanday so'rov
 * ma'lumotini o'qimaydi (cookie ham), shuning uchun statik qobiq sifatida
 * oldindan render bo'ladi. Sessiya brauzerda `/api/auth/me` orqali
 * tekshiriladi - shu sababli `cacheComponents` bilan Suspense talablari
 * kelib chiqmaydi.
 */
export default function Page() {
  return (
    <AppShell>
      <PosScreen />
    </AppShell>
  );
}
