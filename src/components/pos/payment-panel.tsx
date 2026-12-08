"use client";

import {
  Banknote,
  CreditCard,
  Handshake,
  LoaderCircle,
  Receipt,
  Split,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { YunuBrandBlock } from "@/components/brand/yunu-wordmark";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { PaymentType } from "@/generated/prisma/enums";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { fromMinor } from "@/lib/money-client";
import type { CustomerDto } from "@/lib/serializers";
import { formatAmount } from "@/lib/utils";
import {
  selectFinalMinor,
  selectItemCount,
  selectPaidMinor,
  selectTotalMinor,
  useCartStore,
} from "@/store/cart-store";

export type CheckoutState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "retrying"; attempt: number; total: number };

type PaymentPanelProps = {
  currency: string;
  state: CheckoutState;
  onSubmit: () => void;
};

const PAYMENT_OPTIONS: {
  value: PaymentType;
  label: string;
  icon: typeof Banknote;
}[] = [
  { value: "CASH", label: "Naqd", icon: Banknote },
  { value: "CARD", label: "Karta", icon: CreditCard },
  { value: "MIXED", label: "Aralash", icon: Split },
  { value: "DEBT", label: "Qarzga", icon: Handshake },
];

/**
 * Sotuvni hozir yuborib bo'lmasa - sababi (foydalanuvchiga ko'rsatiladi).
 * `null` - hammasi to'g'ri. Paneldagi va telefondagi pastki "Sotish"
 * tugmalari bitta qoidadan foydalanishi uchun alohida hook.
 */
export function useCheckoutProblem(currency: string): string | null {
  const lineCount = useCartStore((store) => store.lines.length);
  const paymentType = useCartStore((store) => store.paymentType);
  const customerId = useCartStore((store) => store.customerId);
  const discountMinor = useCartStore((store) => store.discountMinor);
  const paidDebtMinor = useCartStore((store) => store.paidDebtMinor);
  const totalMinor = useCartStore(selectTotalMinor);
  const finalMinor = useCartStore(selectFinalMinor);
  const paidMinor = useCartStore(selectPaidMinor);

  return useMemo(() => {
    if (lineCount === 0) return "Savat bo'sh";
    if (discountMinor > totalMinor) return "Chegirma umumiy summadan katta";

    if (paymentType === "DEBT" && !customerId) {
      return "Qarzga sotish uchun mijozni tanlang";
    }

    if (paymentType === "MIXED") {
      if (paidMinor !== finalMinor) {
        const diff = finalMinor - paidMinor;
        return diff > 0
          ? `Yana ${formatAmount(fromMinor(diff))} ${currency} taqsimlanishi kerak`
          : `Taqsimot ${formatAmount(fromMinor(-diff))} ${currency} ortiq`;
      }
      if (paidDebtMinor > 0 && !customerId) {
        return "Qarz qismi bor, mijozni tanlang";
      }
    }

    return null;
  }, [
    currency,
    customerId,
    discountMinor,
    finalMinor,
    lineCount,
    paidDebtMinor,
    paidMinor,
    paymentType,
    totalMinor,
  ]);
}

/** "Sotish" tugmasi matni - yuborilayotganda yoki qayta urinishda o'zgaradi. */
function SubmitLabel({ state }: { state: CheckoutState }) {
  if (state.kind === "idle") {
    return (
      <>
        <Receipt className="size-5" />
        Sotish
      </>
    );
  }

  return (
    <>
      <LoaderCircle className="size-5 animate-spin" />
      {state.kind === "retrying"
        ? `Qayta urinilmoqda (${state.attempt}/${state.total})`
        : "Yuborilmoqda..."}
    </>
  );
}

/**
 * Telefonda pastda doim ko'rinib turadigan "To'lanadi + Sotish" paneli.
 *
 * Panel ichidagi "Sotish" tugmasi telefonda sahifaning eng pastida
 * qolardi: savatga 2-3 ta tovar qo'shilishi bilan ko'rinmay ketardi. Bu
 * panel pastki menyuning ustida turadi. To'lov usuli va chegirma esa
 * o'z joyida - savat ostida qoladi.
 */
export function MobileCheckoutBar({
  currency,
  state,
  onSubmit,
}: PaymentPanelProps) {
  const finalMinor = useCartStore(selectFinalMinor);
  const itemCount = useCartStore(selectItemCount);
  const problem = useCheckoutProblem(currency);
  const busy = state.kind !== "idle";

  // Savat bo'sh bo'lsa sabab yozilmaydi - ekranning o'zida ko'rinib turibdi.
  const hint = itemCount > 0 ? problem : null;

  return (
    <div
      className="bg-background/95 fixed inset-x-0 z-30 border-t px-4 py-3 backdrop-blur md:hidden print:hidden"
      style={{
        bottom: "calc(var(--mobile-nav-h) + env(safe-area-inset-bottom))",
      }}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div
            className={
              // `warning-foreground` to'q rejimda qora - fonga singib ketardi.
              hint
                ? "truncate text-xs font-medium text-amber-700 dark:text-amber-300"
                : "text-muted-foreground truncate text-xs"
            }
            role={hint ? "status" : undefined}
          >
            {hint ?? `To'lanadi · ${itemCount} dona`}
          </div>
          <div className="tabular truncate text-xl font-bold">
            {formatAmount(fromMinor(finalMinor))} {currency}
          </div>
        </div>

        <Button
          size="lg"
          className="h-12 shrink-0 px-6 text-base"
          disabled={busy || problem !== null}
          onClick={onSubmit}
        >
          <SubmitLabel state={state} />
        </Button>
      </div>
    </div>
  );
}

export function PaymentPanel({ currency, state, onSubmit }: PaymentPanelProps) {
  const paymentType = useCartStore((store) => store.paymentType);
  const setPaymentType = useCartStore((store) => store.setPaymentType);
  const discountMinor = useCartStore((store) => store.discountMinor);
  const setDiscountMinor = useCartStore((store) => store.setDiscountMinor);
  const customerId = useCartStore((store) => store.customerId);
  const setCustomerId = useCartStore((store) => store.setCustomerId);
  const paidCashMinor = useCartStore((store) => store.paidCashMinor);
  const paidCardMinor = useCartStore((store) => store.paidCardMinor);
  const paidDebtMinor = useCartStore((store) => store.paidDebtMinor);
  const setPaidCashMinor = useCartStore((store) => store.setPaidCashMinor);
  const setPaidCardMinor = useCartStore((store) => store.setPaidCardMinor);
  const setPaidDebtMinor = useCartStore((store) => store.setPaidDebtMinor);

  const totalMinor = useCartStore(selectTotalMinor);
  const finalMinor = useCartStore(selectFinalMinor);
  const itemCount = useCartStore(selectItemCount);

  const needsCustomer = paymentType === "DEBT" || paymentType === "MIXED";
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [customersError, setCustomersError] = useState<string | null>(null);

  // Mijozlar ro'yxati faqat kerak bo'lganda yuklanadi.
  useEffect(() => {
    if (!needsCustomer || customers.length > 0) return;

    let cancelled = false;
    void (async () => {
      try {
        const data = await apiFetch<{ data: CustomerDto[] }>(
          "/api/customers?limit=200",
        );
        if (!cancelled) {
          setCustomers(data.data);
          setCustomersError(null);
        }
      } catch (error) {
        if (!cancelled) setCustomersError(errorMessage(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [customers.length, needsCustomer]);

  const busy = state.kind !== "idle";
  const problem = useCheckoutProblem(currency);

  return (
    <aside className="bg-background flex w-full flex-col gap-4 rounded-lg border p-4 lg:w-96">
      {/* --- To'lov usuli --- */}
      <div className="space-y-2">
        <Label>To&apos;lov usuli</Label>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENT_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = paymentType === option.value;
            return (
              <Button
                key={option.value}
                variant={active ? "default" : "outline"}
                className="h-11 justify-start"
                disabled={busy}
                onClick={() => setPaymentType(option.value)}
              >
                <Icon className="size-4" />
                {option.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* --- Mijoz --- */}
      {needsCustomer ? (
        <div className="space-y-2">
          <Label htmlFor="customer-select">Mijoz</Label>
          <Select
            value={customerId ?? ""}
            onValueChange={(value) => setCustomerId(value || null)}
            disabled={busy}
          >
            <SelectTrigger id="customer-select" className="w-full">
              <SelectValue placeholder="Mijozni tanlang" />
            </SelectTrigger>
            <SelectContent>
              {customers.map((customer) => (
                <SelectItem key={customer.id} value={customer.id}>
                  {customer.fullName}
                  {Number(customer.totalDebt) > 0
                    ? ` - qarzi ${formatAmount(customer.totalDebt)} ${currency}`
                    : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {customersError ? (
            <p className="text-destructive text-xs">{customersError}</p>
          ) : null}
        </div>
      ) : null}

      {/* --- Aralash to'lov taqsimoti --- */}
      {paymentType === "MIXED" ? (
        <div className="space-y-2">
          <Label>Taqsimot</Label>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground w-12 shrink-0 text-sm">
              Naqd
            </span>
            <MoneyInput
              label="Naqd"
              minor={paidCashMinor}
              disabled={busy}
              onChange={setPaidCashMinor}
              className="h-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground w-12 shrink-0 text-sm">
              Karta
            </span>
            <MoneyInput
              label="Karta"
              minor={paidCardMinor}
              disabled={busy}
              onChange={setPaidCardMinor}
              className="h-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground w-12 shrink-0 text-sm">
              Qarz
            </span>
            <MoneyInput
              label="Qarz"
              minor={paidDebtMinor}
              disabled={busy}
              onChange={setPaidDebtMinor}
              className="h-10"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => {
              // Qolgan summani naqdga yozib qo'yamiz - eng ko'p uchraydigan holat.
              const rest = finalMinor - paidCardMinor - paidDebtMinor;
              setPaidCashMinor(Math.max(0, rest));
            }}
          >
            Qolganini naqdga yozish
          </Button>
        </div>
      ) : null}

      {/* --- Chegirma --- */}
      <div className="space-y-2">
        <Label htmlFor="discount-input">Chegirma</Label>
        <MoneyInput
          id="discount-input"
          minor={discountMinor}
          disabled={busy}
          onChange={setDiscountMinor}
          className="h-10"
        />
      </div>

      <Separator />

      {/* --- Jami --- */}
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Tovarlar ({itemCount} dona)</dt>
          <dd className="tabular">
            {formatAmount(fromMinor(totalMinor))} {currency}
          </dd>
        </div>
        {discountMinor > 0 ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Chegirma</dt>
            <dd className="tabular text-destructive">
              -{formatAmount(fromMinor(discountMinor))} {currency}
            </dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between pt-1">
          <dt className="font-semibold">To&apos;lanadi</dt>
          <dd className="tabular text-2xl font-bold">
            {formatAmount(fromMinor(finalMinor))} {currency}
          </dd>
        </div>
      </dl>

      {problem ? (
        <p className="text-muted-foreground text-sm" role="status">
          {problem}
        </p>
      ) : null}

      {/* Telefonda bu tugma o'rniga pastdagi doimiy panel ishlatiladi */}
      <Button
        size="lg"
        className="h-14 text-base max-md:hidden"
        disabled={busy || problem !== null}
        onClick={onSubmit}
      >
        <SubmitLabel state={state} />
      </Button>

      {/* Brend bloki - "Sotish" dan aniq ajratilgan (mt-auto + chegara),
          shuning uchun tugmaga tegmoqchi bo'lganda adashib bosilmaydi. */}
      <div className="mt-auto border-t pt-4">
        <YunuBrandBlock />
      </div>
    </aside>
  );
}
