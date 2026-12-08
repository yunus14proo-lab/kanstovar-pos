"use client";

import { HandCoins, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { MoneyInput } from "@/components/money-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { fromMinor, toMinor } from "@/lib/money-client";
import type { CustomerDto, DebtTransactionDto, SaleDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";

type CustomerDetail = CustomerDto & {
  debtTransactions: (DebtTransactionDto & { receiptNumber: number | null })[];
  sales: SaleDto[];
};

type CustomerCardProps = {
  customerId: string | null;
  currency: string;
  onClose: () => void;
  onChanged: () => void;
};

/** Mijoz kartasi: qarz tarixi va to'lov qabul qilish. */
export function CustomerCard({
  customerId,
  currency,
  onClose,
  onChanged,
}: CustomerCardProps) {
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [amountMinor, setAmountMinor] = useState(0);
  const [note, setNote] = useState("");
  const [paying, setPaying] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (customerId === null) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiFetch<CustomerDetail>(
          `/api/customers/${customerId}`,
        );
        if (!cancelled) {
          setDetail(data);
          setError(null);
          setAmountMinor(toMinor(data.totalDebt));
          setNote("");
        }
      } catch (caught) {
        if (!cancelled) {
          setDetail(null);
          setError(errorMessage(caught));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [customerId, reloadToken]);

  const debtMinor = detail ? toMinor(detail.totalDebt) : 0;

  const pay = useCallback(async () => {
    if (!detail) return;

    if (amountMinor <= 0) {
      toast.error("To'lov summasi 0 dan katta bo'lishi kerak");
      return;
    }
    if (amountMinor > debtMinor) {
      toast.error("To'lov qarzdan katta bo'lishi mumkin emas");
      return;
    }

    setPaying(true);
    try {
      await apiFetch(`/api/customers/${detail.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount: fromMinor(amountMinor),
          ...(note.trim() === "" ? {} : { note: note.trim() }),
        }),
      });

      toast.success("To'lov qabul qilindi", {
        description: `${formatAmount(fromMinor(amountMinor))} ${currency}`,
      });

      setReloadToken((value) => value + 1);
      onChanged();
    } catch (error) {
      toast.error("To'lov qabul qilinmadi", {
        description: errorMessage(error),
      });
    } finally {
      setPaying(false);
    }
  }, [amountMinor, currency, debtMinor, detail, note, onChanged]);

  return (
    <Dialog
      open={customerId !== null}
      onOpenChange={(next) => !next && onClose()}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{detail?.fullName ?? "Mijoz"}</DialogTitle>
          <DialogDescription>
            {detail ? detail.phone : "Yuklanmoqda..."}
          </DialogDescription>
        </DialogHeader>

        {loading && !detail ? (
          <div className="flex justify-center p-10">
            <LoaderCircle className="text-muted-foreground size-6 animate-spin" />
          </div>
        ) : error ? (
          <p className="text-destructive p-6 text-center text-sm">{error}</p>
        ) : detail ? (
          <div className="space-y-4">
            <div className="bg-muted/40 flex items-baseline justify-between rounded-lg border p-3">
              <span className="text-muted-foreground text-sm">Umumiy qarz</span>
              <span
                className={
                  debtMinor > 0
                    ? "tabular text-destructive text-2xl font-bold"
                    : "tabular text-success text-2xl font-bold"
                }
              >
                {formatAmount(detail.totalDebt)} {currency}
              </span>
            </div>

            {debtMinor > 0 ? (
              <div className="space-y-2 rounded-lg border p-3">
                <Label className="flex items-center gap-2">
                  <HandCoins className="text-primary size-4" />
                  Qarz to&apos;lash
                </Label>

                <div className="flex gap-2">
                  <MoneyInput
                    minor={amountMinor}
                    onChange={setAmountMinor}
                    disabled={paying}
                    label="To'lov summasi"
                    className="h-10"
                  />
                  <Button
                    variant="outline"
                    disabled={paying}
                    onClick={() => setAmountMinor(debtMinor)}
                  >
                    To&apos;liq
                  </Button>
                </div>

                <Input
                  value={note}
                  placeholder="Izoh (ixtiyoriy)"
                  disabled={paying}
                  onChange={(event) => setNote(event.target.value)}
                />

                <Button
                  className="w-full"
                  disabled={paying || amountMinor <= 0}
                  onClick={() => void pay()}
                >
                  {paying ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : null}
                  {formatAmount(fromMinor(amountMinor))} {currency} qabul qilish
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground rounded-lg border p-3 text-center text-sm">
                Qarz yo&apos;q
              </p>
            )}

            <Separator />

            <div>
              <h3 className="mb-2 text-sm font-semibold">Qarz tarixi</h3>
              {detail.debtTransactions.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Hali harakat yo&apos;q
                </p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {detail.debtTransactions.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 px-3 py-2 text-sm"
                    >
                      <Badge
                        variant={
                          item.type === "DEBT_ADDED" ? "secondary" : "default"
                        }
                      >
                        {item.type === "PAYMENT"
                          ? "To'lov"
                          : item.type === "RETURN"
                            ? "Vozvrat"
                            : "Qarz"}
                      </Badge>

                      <span className="min-w-0 flex-1">
                        <span className="text-muted-foreground block text-xs">
                          {formatDateTime(item.createdAt)}
                          {item.receiptNumber !== null
                            ? ` - chek #${item.receiptNumber}`
                            : ""}
                        </span>
                        {item.note ? (
                          <span className="block truncate text-xs">
                            {item.note}
                          </span>
                        ) : null}
                      </span>

                      <span
                        className={
                          item.type === "DEBT_ADDED"
                            ? "tabular text-destructive font-medium"
                            : "tabular text-success font-medium"
                        }
                      >
                        {item.type === "DEBT_ADDED" ? "+" : "-"}
                        {formatAmount(item.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
