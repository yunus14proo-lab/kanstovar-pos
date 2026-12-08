"use client";

import { LoaderCircle, Minus, Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  apiFetch,
  apiFetchWithRetry,
  errorMessage,
  NetworkError,
} from "@/lib/api-client";
import { fromMinor, toMinor } from "@/lib/money-client";
import type { SaleDto } from "@/lib/serializers";
import { formatAmount } from "@/lib/utils";

type ReturnDialogProps = {
  sale: SaleDto | null;
  currency: string;
  onClose: () => void;
  /** Qaytarish o'tdi - ro'yxat va hisobotni yangilash kerak. */
  onReturned: () => void;
};

/** Chek bo'yicha vozvrat oynasi: qisman yoki to'liq. */
export function ReturnDialog({ sale, ...props }: ReturnDialogProps) {
  return (
    <Dialog
      open={sale !== null}
      onOpenChange={(next) => !next && props.onClose()}
    >
      <DialogContent className="max-h-[90vh] grid-cols-1 overflow-y-auto sm:max-w-lg">
        {/* `key` - boshqa chek ochilganda tanlov tozalanadi. */}
        {sale ? <ReturnForm key={sale.id} initialSale={sale} {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ReturnForm({
  initialSale,
  currency,
  onClose,
  onReturned,
}: Omit<ReturnDialogProps, "sale"> & { initialSale: SaleDto }) {
  const [sale, setSale] = useState(initialSale);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<SaleDto["returns"][number] | null>(null);

  const selected = sale.items
    .map((item) => ({
      item,
      quantity: Math.min(
        quantities[item.id] ?? 0,
        item.quantity - item.returnedQty,
      ),
    }))
    .filter((row) => row.quantity > 0);

  // Serverdagi hisobning o'zi: chegirma mutanosib taqsimlanadi.
  const totalMinor = toMinor(sale.totalAmount);
  const finalMinor = toMinor(sale.finalAmount);
  const refundFor = (gross: number) =>
    totalMinor === 0 ? 0 : Math.round((finalMinor * gross) / totalMinor);
  const returnedGross = sale.items.reduce(
    (total, item) => total + toMinor(item.unitPrice) * item.returnedQty,
    0,
  );
  const selectedGross = selected.reduce(
    (total, row) => total + toMinor(row.item.unitPrice) * row.quantity,
    0,
  );
  const refundMinor =
    refundFor(returnedGross + selectedGross) - refundFor(returnedGross);

  const setQuantity = (id: string, value: number, available: number) =>
    setQuantities((current) => ({
      ...current,
      [id]: Math.max(0, Math.min(Math.trunc(value) || 0, available)),
    }));

  const selectAll = () =>
    setQuantities(
      Object.fromEntries(
        sale.items.map((item) => [item.id, item.quantity - item.returnedQty]),
      ),
    );

  const submit = async () => {
    setSaving(true);
    try {
      const result = await apiFetchWithRetry<{
        returnId: string;
        sale: SaleDto;
      }>(`/api/sales/${sale.id}/returns`, {
        method: "POST",
        body: JSON.stringify({
          items: selected.map((row) => ({
            saleItemId: row.item.id,
            quantity: row.quantity,
          })),
          ...(note.trim() === "" ? {} : { note: note.trim() }),
        }),
      });

      setSale(result.sale);
      setDone(
        result.sale.returns.find((entry) => entry.id === result.returnId) ??
          null,
      );
      onReturned();
    } catch (error) {
      toast.error(
        error instanceof NetworkError
          ? "Javob kelmadi - qayta bosishdan oldin qoldiqni tekshiring"
          : "Qaytarish bajarilmadi",
        { description: errorMessage(error) },
      );
      // Amal o'tgan bo'lishi ham mumkin - chekning hozirgi holatini olamiz.
      try {
        setSale(await apiFetch<SaleDto>(`/api/sales/${sale.id}`));
        setQuantities({});
        onReturned();
      } catch {
        // Server hali javob bermayapti - tanlov o'z holicha qoladi.
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Undo2 className="size-5" />
          Vozvrat - chek #{sale.receiptNumber}
        </DialogTitle>
        <DialogDescription>
          {done
            ? `Vozvrat #${done.returnNumber} saqlandi, tovar omborga qaytdi`
            : "Qaytarilayotgan tovar sonini tanlang"}
        </DialogDescription>
      </DialogHeader>

      {done ? (
        <>
          <dl className="space-y-1.5 rounded-lg border p-3 text-sm">
            <ResultRow
              label="Mijozga NAQD bering"
              value={done.refundCash}
              currency={currency}
            />
            <ResultRow
              label="KARTAGA qaytaring"
              value={done.refundCard}
              currency={currency}
            />
            <ResultRow
              label="Qarzidan ayirildi"
              value={done.refundDebt}
              currency={currency}
            />
          </dl>
          <DialogFooter>
            <Button className="w-full" onClick={onClose}>
              Yopish
            </Button>
          </DialogFooter>
        </>
      ) : (
        <>
          <ul className="divide-y rounded-md border">
            {sale.items.map((item) => {
              const available = item.quantity - item.returnedQty;
              const quantity = Math.min(quantities[item.id] ?? 0, available);

              return (
                <li key={item.id} className="flex items-center gap-3 p-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {item.productName}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {formatAmount(item.unitPrice)} x {item.quantity}
                      {item.returnedQty > 0
                        ? ` - qaytgan: ${item.returnedQty}`
                        : ""}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`${item.productName}: kamaytirish`}
                      disabled={saving || quantity <= 0}
                      onClick={() =>
                        setQuantity(item.id, quantity - 1, available)
                      }
                    >
                      <Minus className="size-4" />
                    </Button>
                    <Input
                      inputMode="numeric"
                      aria-label={`${item.productName}: qaytariladigan son`}
                      className="tabular w-14 text-center"
                      value={String(quantity)}
                      disabled={saving || available === 0}
                      onFocus={(event) => event.target.select()}
                      onChange={(event) =>
                        setQuantity(
                          item.id,
                          Number(event.target.value.replace(/\D/g, "")),
                          available,
                        )
                      }
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`${item.productName}: ko'paytirish`}
                      disabled={saving || quantity >= available}
                      onClick={() =>
                        setQuantity(item.id, quantity + 1, available)
                      }
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          {sale.returnStatus === "FULL" ? (
            <p className="text-muted-foreground text-center text-sm">
              Bu chek to&apos;liq qaytarilgan
            </p>
          ) : (
            <>
              <Button variant="outline" disabled={saving} onClick={selectAll}>
                Hammasini qaytarish
              </Button>

              <Input
                value={note}
                maxLength={400}
                placeholder="Sabab (ixtiyoriy)"
                disabled={saving}
                onChange={(event) => setNote(event.target.value)}
              />

              <div className="flex items-baseline justify-between">
                <span className="font-semibold">Qaytariladi</span>
                <span className="tabular text-xl font-bold">
                  {formatAmount(fromMinor(refundMinor))} {currency}
                </span>
              </div>
              {Number(sale.paidDebt) > 0 ? (
                <p className="text-muted-foreground text-xs">
                  Avval mijozning qarzidan ayiriladi, ortgani pul bilan
                  qaytariladi.
                </p>
              ) : null}
            </>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={saving} onClick={onClose}>
              Bekor qilish
            </Button>
            <Button
              variant="destructive"
              disabled={saving || selected.length === 0}
              onClick={() => void submit()}
            >
              {saving ? <LoaderCircle className="size-4 animate-spin" /> : null}
              Qaytarishni tasdiqlash
            </Button>
          </DialogFooter>
        </>
      )}
    </>
  );
}

function ResultRow({
  label,
  value,
  currency,
}: {
  label: string;
  value: string;
  currency: string;
}) {
  if (Number(value) === 0) return null;

  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt>{label}</dt>
      <dd className="tabular text-lg font-bold">
        {formatAmount(value)} {currency}
      </dd>
    </div>
  );
}
