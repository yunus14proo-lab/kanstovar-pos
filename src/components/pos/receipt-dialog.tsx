"use client";

import { CheckCircle2, Printer } from "lucide-react";

import {
  printReceipt,
  ReceiptPrintable,
} from "@/components/receipt/receipt-printable";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { SaleDto, StoreSettingsDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  MIXED: "Aralash",
  DEBT: "Qarzga",
};

type ReceiptDialogProps = {
  sale: SaleDto | null;
  settings: StoreSettingsDto | null;
  onClose: () => void;
};

/** Sotuv muvaffaqiyatli bo'lgach ko'rinadigan chek. */
export function ReceiptDialog({ sale, settings, onClose }: ReceiptDialogProps) {
  const currency = settings?.currency ?? "so'm";

  return (
    <Dialog
      open={sale !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="text-success size-5" />
            Sotuv saqlandi
          </DialogTitle>
          <DialogDescription>
            {sale ? `Chek #${sale.receiptNumber}` : null}
          </DialogDescription>
        </DialogHeader>

        {sale ? (
          <div
            className="bg-muted/40 mx-auto w-full space-y-2 rounded-md border p-3 font-mono text-xs"
            style={{
              maxWidth: settings?.receiptWidth === "80mm" ? "20rem" : "16rem",
            }}
          >
            <div className="space-y-0.5 text-center font-sans">
              <p className="text-sm font-semibold">
                {settings?.storeName ?? "Do'kon"}
              </p>
              {settings?.address ? <p>{settings.address}</p> : null}
              {settings?.phone ? <p>{settings.phone}</p> : null}
            </div>

            <Separator />

            <div className="flex justify-between">
              <span>Chek</span>
              <span>#{sale.receiptNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Vaqt</span>
              <span>{formatDateTime(sale.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>Kassir</span>
              <span>{sale.user?.name ?? "-"}</span>
            </div>

            <Separator />

            <ul className="space-y-1">
              {sale.items.map((item) => (
                <li key={item.id}>
                  <div className="truncate font-sans">{item.productName}</div>
                  <div className="flex justify-between">
                    <span>
                      {item.quantity} x {formatAmount(item.unitPrice)}
                    </span>
                    <span>{formatAmount(item.subtotal)}</span>
                  </div>
                </li>
              ))}
            </ul>

            <Separator />

            <div className="flex justify-between">
              <span>Jami</span>
              <span>{formatAmount(sale.totalAmount)}</span>
            </div>
            {Number(sale.discount) > 0 ? (
              <div className="flex justify-between">
                <span>Chegirma</span>
                <span>-{formatAmount(sale.discount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-sm font-semibold">
              <span>To&apos;landi</span>
              <span>
                {formatAmount(sale.finalAmount)} {currency}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Usul</span>
              <span>{PAYMENT_LABELS[sale.paymentType] ?? sale.paymentType}</span>
            </div>

            {sale.paymentType === "MIXED" ? (
              <div className="space-y-0.5 ps-2">
                <div className="flex justify-between">
                  <span>naqd</span>
                  <span>{formatAmount(sale.paidCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span>karta</span>
                  <span>{formatAmount(sale.paidCard)}</span>
                </div>
                <div className="flex justify-between">
                  <span>qarz</span>
                  <span>{formatAmount(sale.paidDebt)}</span>
                </div>
              </div>
            ) : null}

            {sale.customer ? (
              <div className="flex justify-between">
                <span>Mijoz</span>
                <span className="font-sans">{sale.customer.fullName}</span>
              </div>
            ) : null}

            {settings?.receiptFooter ? (
              <>
                <Separator />
                <p className="text-center font-sans">{settings.receiptFooter}</p>
              </>
            ) : null}
          </div>
        ) : null}

        {/* Ekranda ko'rinmaydi, faqat chop etishda chiqadi. */}
        {sale ? <ReceiptPrintable sale={sale} settings={settings} /> : null}

        <DialogFooter className="gap-2 sm:flex-col">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => printReceipt()}
          >
            <Printer className="size-4" />
            Chek chiqarish ({settings?.receiptWidth ?? "58mm"})
          </Button>
          <Button className="w-full" onClick={onClose}>
            Yangi sotuv
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
