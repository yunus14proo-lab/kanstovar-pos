"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";

import { CartTable } from "@/components/pos/cart-table";
import {
  MobileCheckoutBar,
  PaymentPanel,
  type CheckoutState,
} from "@/components/pos/payment-panel";
import { ReceiptDialog } from "@/components/pos/receipt-dialog";
import { ScannerPanel } from "@/components/pos/scanner-panel";
import { useScanner } from "@/hooks/use-scanner";
import {
  ApiClientError,
  apiFetchWithRetry,
  errorMessage,
  NetworkError,
  READ_RETRY_CODES,
} from "@/lib/api-client";
import { beepError, beepSuccess, beepWarning } from "@/lib/beep";
import { fromMinor } from "@/lib/money-client";
import { recoverScanPair } from "@/lib/scanner";
import type { ProductDto, SaleDto } from "@/lib/serializers";
import { useAuthStore } from "@/store/auth-store";
import { selectSaleItems, useCartStore } from "@/store/cart-store";
import { useSettingsStore } from "@/store/settings-store";

export function PosScreen() {
  const logout = useAuthStore((state) => state.logout);
  const addProduct = useCartStore((state) => state.addProduct);
  const settings = useSettingsStore((state) => state.settings);

  const [checkout, setCheckout] = useState<CheckoutState>({ kind: "idle" });
  const [receipt, setReceipt] = useState<SaleDto | null>(null);

  const currency = settings?.currency ?? "so'm";

  /** Shtrix-kod bo'yicha tovarni topadi. Topilmasa null. */
  const lookupBarcode = useCallback(
    async (code: string): Promise<ProductDto | null> => {
      try {
        // O'qish idempotent - baza uyg'onayotgan bo'lsa qayta urinib ko'ramiz,
        // shunda kunning birinchi skanerlashi bekorga yo'qolmaydi.
        return await apiFetchWithRetry<ProductDto>(
          `/api/products/barcode/${encodeURIComponent(code)}`,
          { method: "GET" },
          undefined,
          READ_RETRY_CODES,
        );
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 404) {
          return null;
        }
        throw error;
      }
    },
    [],
  );

  /** Tovarni savatga qo'shadi va qoldiqni tekshiradi. */
  const addScannedProduct = useCallback(
    (product: ProductDto) => {
      const existing = useCartStore
        .getState()
        .lines.find((line) => line.productId === product.id);
      const nextQuantity = (existing?.quantity ?? 0) + 1;

      addProduct(
        {
          id: product.id,
          name: product.name,
          barcode: product.barcode,
          unitType: product.unitType,
          sellPrice: product.sellPrice,
          stockQty: product.stockQty,
        },
        1,
      );

      if (nextQuantity > product.stockQty) {
        beepWarning();
        toast.warning(`${product.name}: omborda ${product.stockQty} dona bor`, {
          description: `Savatda ${nextQuantity} dona bo'ldi`,
        });
        return;
      }

      beepSuccess();
      toast.success(product.name, {
        description: `${nextQuantity} dona - ${product.sellPrice} ${currency}`,
      });
    },
    [addProduct, currency],
  );

  /**
   * Skanerdan kelgan kod. Navbat ketma-ket chaqiradi, shuning uchun bu
   * funksiya ichida `await` qilish xavfsiz - keyingi skanerlash kutib turadi.
   */
  const handleScan = useCallback(
    async (code: string) => {
      try {
        const product = await lookupBarcode(code);
        if (product) {
          addScannedProduct(product);
          return;
        }

        // Ikki skaner kodi qo'shilib ketgan bo'lishi mumkin.
        const pair = recoverScanPair(code);
        if (pair) {
          const [first, second] = await Promise.all([
            lookupBarcode(pair[0]),
            lookupBarcode(pair[1]),
          ]);

          const found = [first, second].filter(
            (item): item is ProductDto => item !== null,
          );

          if (found.length > 0) {
            for (const product of found) addScannedProduct(product);
            toast.info("Ikki skanerlash qo'shilib ketgan edi - ajratildi", {
              description: pair.join(" + "),
            });
            return;
          }
        }

        beepError();
        toast.error("Shtrix-kod topilmadi", { description: code });
      } catch (error) {
        beepError();
        if (error instanceof ApiClientError && error.status === 401) {
          toast.error("Sessiya tugadi, qaytadan kiring");
          await logout();
          return;
        }
        toast.error(errorMessage(error));
      }
    },
    [addScannedProduct, logout, lookupBarcode],
  );

  const { submit, bufferPreview, stats } = useScanner({
    // Chek ochiq turganda skanerni to'xtatamiz.
    enabled: receipt === null,
    onScan: handleScan,
  });

  const handleCheckout = useCallback(async () => {
    const state = useCartStore.getState();

    const payload = {
      items: selectSaleItems(state),
      discount: fromMinor(state.discountMinor),
      paymentType: state.paymentType,
      ...(state.customerId ? { customerId: state.customerId } : {}),
      ...(state.paymentType === "MIXED"
        ? {
            paidCash: fromMinor(state.paidCashMinor),
            paidCard: fromMinor(state.paidCardMinor),
            paidDebt: fromMinor(state.paidDebtMinor),
          }
        : {}),
    };

    setCheckout({ kind: "submitting" });

    try {
      const sale = await apiFetchWithRetry<SaleDto>(
        "/api/sales",
        { method: "POST", body: JSON.stringify(payload) },
        (attempt, total) => setCheckout({ kind: "retrying", attempt, total }),
      );

      state.clear();
      setReceipt(sale);
      beepSuccess();
    } catch (error) {
      beepError();

      if (error instanceof NetworkError) {
        // Javob kelmadi: sotuv o'tgan bo'lishi ham mumkin, shuning uchun
        // avtomatik qayta yuborilMAYDI (ikkinchi chek yozilib qolmasligi uchun).
        toast.error("Serverdan javob kelmadi", {
          description:
            "Sotuv o'tgan bo'lishi mumkin. Savatni tozalashdan oldin sotuvlar ro'yxatini tekshiring.",
          duration: 12000,
        });
      } else if (error instanceof ApiClientError && error.status === 401) {
        toast.error("Sessiya tugadi, qaytadan kiring");
        await logout();
      } else {
        toast.error("Sotuv amalga oshmadi", {
          description: errorMessage(error),
          duration: 8000,
        });
      }
    } finally {
      setCheckout({ kind: "idle" });
    }
  }, [logout]);

  return (
    // Telefonda pastdagi doimiy "Sotish" paneli ostida kontent qolmasin.
    <div className="flex flex-1 flex-col gap-4 p-4 max-md:pb-[calc(var(--mobile-checkout-h)+1rem)] lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <ScannerPanel
          onSubmitCode={submit}
          onPickProduct={addScannedProduct}
          bufferPreview={bufferPreview}
          currency={currency}
          stats={stats}
        />
        <CartTable currency={currency} />
      </div>

      <PaymentPanel
        currency={currency}
        state={checkout}
        onSubmit={() => void handleCheckout()}
      />

      <MobileCheckoutBar
        currency={currency}
        state={checkout}
        onSubmit={() => void handleCheckout()}
      />

      <ReceiptDialog
        sale={receipt}
        settings={settings}
        onClose={() => setReceipt(null)}
      />
    </div>
  );
}
