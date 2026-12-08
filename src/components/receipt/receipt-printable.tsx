"use client";

import type { SaleDto, StoreSettingsDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  MIXED: "Aralash",
  DEBT: "Qarzga",
};

/** Chek kengligiga qarab o'lchamlar. */
const WIDTH_PRESETS = {
  "58mm": { width: "58mm", padding: "2mm", fontSize: "10px", lineHeight: 1.35 },
  "80mm": { width: "80mm", padding: "2.5mm", fontSize: "11px", lineHeight: 1.35 },
} as const;

type ReceiptPrintableProps = {
  sale: SaleDto;
  settings: StoreSettingsDto | null;
};

/**
 * Termoprinter uchun chek shabloni.
 */
export function ReceiptPrintable({ sale, settings }: ReceiptPrintableProps) {
  const width = settings?.receiptWidth === "80mm" ? "80mm" : "58mm";
  const preset = WIDTH_PRESETS[width];
  const currency = settings?.currency ?? "so'm";

  return (
    <div
      className="receipt-printable-root"
      style={{
        width: preset.width,
        maxWidth: preset.width,
        padding: preset.padding,
        fontSize: preset.fontSize,
        lineHeight: preset.lineHeight,
        color: "#000",
        background: "#fff",
        boxSizing: "border-box",
      }}
    >
      {/* Qog'oz kengligini printerga aytamiz va ortiqcha 2-varaqni oldini olamiz */}
      <style>{`
        @media print {
          @page {
            size: ${preset.width} auto;
            margin: 0;
          }

          html,
          body {
            width: ${preset.width} !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
          }

          .receipt-printable-root {
            width: ${preset.width} !important;
            max-width: ${preset.width} !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            break-inside: avoid-page;
            page-break-inside: avoid;
            break-after: avoid-page;
            page-break-after: avoid;
          }
        }
      `}</style>

      <div style={{ textAlign: "center", marginBottom: "2mm" }}>
        <div style={{ fontWeight: 700, fontSize: "1.15em" }}>
          {settings?.storeName ?? "Do'kon"}
        </div>
        {settings?.address ? <div>{settings.address}</div> : null}
        {settings?.phone ? <div>{settings.phone}</div> : null}
      </div>

      <Divider />

      <Row label="Chek" value={`#${sale.receiptNumber}`} />
      <Row label="Sana" value={formatDateTime(sale.createdAt)} />
      <Row label="Kassir" value={sale.user?.name ?? "-"} />
      {sale.customer ? (
        <Row label="Mijoz" value={sale.customer.fullName} />
      ) : null}

      <Divider />

      {sale.items.map((item) => (
        <div key={item.id} style={{ marginBottom: "1mm" }}>
          <div>{item.productName ?? "Tovar"}</div>
          <Row
            label={`${item.quantity} x ${formatAmount(item.unitPrice)}`}
            value={formatAmount(item.subtotal)}
          />
        </div>
      ))}

      <Divider />

      <Row label="Jami" value={formatAmount(sale.totalAmount)} />
      {Number(sale.discount) > 0 ? (
        <Row label="Chegirma" value={`-${formatAmount(sale.discount)}`} />
      ) : null}
      <Row
        label="TO'LANDI"
        value={`${formatAmount(sale.finalAmount)} ${currency}`}
        bold
      />
      <Row
        label="Usul"
        value={PAYMENT_LABELS[sale.paymentType] ?? sale.paymentType}
      />

      {sale.paymentType === "MIXED" ? (
        <div style={{ paddingInlineStart: "3mm" }}>
          <Row label="naqd" value={formatAmount(sale.paidCash)} />
          <Row label="karta" value={formatAmount(sale.paidCard)} />
          <Row label="qarz" value={formatAmount(sale.paidDebt)} />
        </div>
      ) : null}

      {sale.paymentType === "DEBT" ? (
        <Row label="Qarzga yozildi" value={formatAmount(sale.paidDebt)} />
      ) : null}

      {settings?.receiptFooter ? (
        <>
          <Divider />
          <div style={{ textAlign: "center" }}>{settings.receiptFooter}</div>
        </>
      ) : null}

      <div style={{ height: "3mm" }} />
    </div>
  );
}

function Divider() {
  return (
    <div
      aria-hidden
      style={{
        borderTop: "1px dashed #000",
        margin: "1.5mm 0",
      }}
    />
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: "2mm",
        fontWeight: bold ? 700 : undefined,
      }}
    >
      <span style={{ overflow: "hidden" }}>{label}</span>
      <span style={{ whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

/** Brauzerning chop etish oynasini ochadi. */
export function printReceipt() {
  if (typeof window === "undefined") return;
  window.print();
}