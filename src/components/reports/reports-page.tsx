"use client";

import { LoaderCircle, Lock, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ReturnDialog } from "@/components/receipt/return-dialog";
import { SaleDialog } from "@/components/receipt/sale-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  apiFetch,
  apiFetchWithRetry,
  errorMessage,
  READ_RETRY_CODES,
} from "@/lib/api-client";
import type { SaleDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useSettingsStore } from "@/store/settings-store";

type ReportSummary = {
  range: { from: string; to: string };
  scope: { role: string; userId: string | null; locked: boolean };
  totals: {
    salesCount: number;
    grossTotal: string;
    discount: string;
    revenue: string;
    profit: string;
    averageReceipt: string;
  };
  returns: {
    count: number;
    amount: string;
    cash: string;
    card: string;
    debt: string;
  };
  tender: { cash: string; card: string; debt: string };
  byPaymentType: { paymentType: string; count: number; amount: string }[];
  topProducts: {
    productId: string;
    name: string;
    barcode: string;
    quantity: number;
    revenue: string;
    profit: string;
  }[];
  cashiers: {
    userId: string | null;
    name: string;
    count: number;
    revenue: string;
    profit: string;
  }[];
};

/** O'qish so'rovi: baza uyg'onayotgan bo'lsa qayta urinadi. */
function readJson<T>(path: string): Promise<T> {
  return apiFetchWithRetry<T>(path, { method: "GET" }, undefined, READ_RETRY_CODES);
}

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  MIXED: "Aralash",
  DEBT: "Qarzga",
};

type Preset = "today" | "yesterday" | "week" | "month" | "custom";

/** Sana oraliqlarini MAHALLIY vaqtda hisoblaydi va ISO ga o'giradi. */
function buildRange(preset: Preset, customFrom: string, customTo: string) {
  const startOfDay = (date: Date) => {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
  };
  const endOfDay = (date: Date) => {
    const copy = new Date(date);
    copy.setHours(23, 59, 59, 999);
    return copy;
  };

  const now = new Date();

  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: now };
    case "yesterday": {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      return { from: startOfDay(yesterday), to: endOfDay(yesterday) };
    }
    case "week": {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { from: startOfDay(start), to: now };
    }
    case "month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: start, to: now };
    }
    case "custom": {
      const from = customFrom ? startOfDay(new Date(customFrom)) : startOfDay(now);
      const to = customTo ? endOfDay(new Date(customTo)) : now;
      return { from, to };
    }
  }
}

export function ReportsPage() {
  const user = useAuthStore((state) => state.user);
  const settings = useSettingsStore((state) => state.settings);
  const currency = settings?.currency ?? "so'm";
  const isAdmin = user?.role === "ADMIN";

  const [preset, setPreset] = useState<Preset>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [cashierId, setCashierId] = useState<string>("all");

  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [sales, setSales] = useState<SaleDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openSale, setOpenSale] = useState<SaleDto | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [returnSale, setReturnSale] = useState<SaleDto | null>(null);
  const [receiptSearch, setReceiptSearch] = useState("");

  // `retryToken` ham bog'liqlik: vozvratdan keyin "hozirgacha" oralig'i
  // yangilanmasa, yangi qaytarish hisobotga kirmay qoladi.
  const range = useMemo(
    () => buildRange(preset, customFrom, customTo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [customFrom, customTo, preset, retryToken],
  );

  /** Sana oralig'idan tashqaridagi chekni raqami bo'yicha ochish. */
  const findReceipt = async () => {
    const number = receiptSearch.trim();
    if (number === "") return;
    try {
      setOpenSale(await apiFetch<SaleDto>(`/api/sales/${number}`));
      setReceiptSearch("");
    } catch (caught) {
      toast.error("Chek topilmadi", { description: errorMessage(caught) });
    }
  };

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          from: range.from.toISOString(),
          to: range.to.toISOString(),
        });
        if (isAdmin && cashierId !== "all") params.set("userId", cashierId);

        const [summaryData, salesData] = await Promise.all([
          readJson<ReportSummary>(`/api/reports/summary?${params.toString()}`),
          readJson<{ data: SaleDto[] }>(
            `/api/sales?${params.toString()}&limit=100`,
          ),
        ]);

        if (!cancelled) {
          setSummary(summaryData);
          setSales(salesData.data);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setSummary(null);
          setSales([]);
          setError(errorMessage(caught));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cashierId, isAdmin, range]);

  const presetButton = useCallback(
    (value: Preset, label: string) => (
      <Button
        key={value}
        variant={preset === value ? "default" : "outline"}
        size="sm"
        onClick={() => setPreset(value)}
      >
        {label}
      </Button>
    ),
    [preset],
  );

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      {/* --- Filtrlar --- */}
      <div className="bg-background flex flex-wrap items-end gap-3 rounded-lg border p-3">
        <div className="flex flex-wrap gap-1.5">
          {presetButton("today", "Bugun")}
          {presetButton("yesterday", "Kecha")}
          {presetButton("week", "Hafta")}
          {presetButton("month", "Oy")}
          {presetButton("custom", "Ixtiyoriy")}
        </div>

        {preset === "custom" ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="r-from" className="text-xs">
                Dan
              </Label>
              <Input
                id="r-from"
                type="date"
                value={customFrom}
                className="h-9"
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="r-to" className="text-xs">
                Gacha
              </Label>
              <Input
                id="r-to"
                type="date"
                value={customTo}
                className="h-9"
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </div>
          </div>
        ) : null}

        {isAdmin ? (
          <div className="grid gap-1">
            <Label htmlFor="r-cashier" className="text-xs">
              Kassir
            </Label>
            <Select value={cashierId} onValueChange={setCashierId}>
              <SelectTrigger id="r-cashier" className="h-9 w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Hammasi</SelectItem>
                {(summary?.cashiers ?? [])
                  .filter((row) => row.userId !== null)
                  .map((row) => (
                    <SelectItem key={row.userId} value={row.userId as string}>
                      {row.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <Badge variant="secondary" className="gap-1">
            <Lock className="size-3" />
            Faqat o&apos;z smenangiz
          </Badge>
        )}

        <span className="text-muted-foreground ms-auto text-xs">
          {formatDateTime(range.from.toISOString())} -{" "}
          {formatDateTime(range.to.toISOString())}
        </span>
      </div>

      {loading && summary === null ? (
        <div className="flex flex-1 items-center justify-center">
          <LoaderCircle className="text-muted-foreground size-8 animate-spin" />
        </div>
      ) : error ? (
        <ErrorBox message={error} onRetry={() => setRetryToken((n) => n + 1)} />
      ) : summary ? (
        <>
          {/* --- Asosiy ko'rsatkichlar --- */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              label="Umumiy tushum"
              value={`${formatAmount(summary.totals.revenue)} ${currency}`}
              accent
            />
            <Metric
              label="Taxminiy foyda"
              value={`${formatAmount(summary.totals.profit)} ${currency}`}
            />
            <Metric
              label="Cheklar soni"
              value={String(summary.totals.salesCount)}
            />
            <Metric
              label="O'rtacha chek"
              value={`${formatAmount(summary.totals.averageReceipt)} ${currency}`}
            />
          </div>

          {/* --- Tushum shakllari --- */}
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="bg-background rounded-lg border p-3">
              <h3 className="mb-2 text-sm font-semibold">
                Qaysi shaklda tushdi (kassa yopish uchun)
              </h3>
              <dl className="space-y-1.5 text-sm">
                <TenderRow
                  label="Naqd"
                  value={summary.tender.cash}
                  currency={currency}
                />
                <TenderRow
                  label="Karta"
                  value={summary.tender.card}
                  currency={currency}
                />
                <TenderRow
                  label="Qarzga yozildi"
                  value={summary.tender.debt}
                  currency={currency}
                />
                {summary.returns.count > 0 ? (
                  <TenderRow
                    label={`Qaytarilgan (${summary.returns.count} ta, yuqorida ayirilgan)`}
                    value={summary.returns.amount}
                    currency={currency}
                  />
                ) : null}
                {Number(summary.totals.discount) > 0 ? (
                  <TenderRow
                    label="Berilgan chegirma"
                    value={summary.totals.discount}
                    currency={currency}
                  />
                ) : null}
              </dl>
            </div>

            <div className="bg-background rounded-lg border p-3">
              <h3 className="mb-2 text-sm font-semibold">
                To&apos;lov turlari bo&apos;yicha cheklar
              </h3>
              {summary.byPaymentType.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Bu oraliqda sotuv yo&apos;q
                </p>
              ) : (
                <dl className="space-y-1.5 text-sm">
                  {summary.byPaymentType.map((row) => (
                    <div
                      key={row.paymentType}
                      className="flex justify-between gap-2"
                    >
                      <dt className="text-muted-foreground">
                        {PAYMENT_LABELS[row.paymentType] ?? row.paymentType}
                        <span className="ms-1 text-xs">({row.count} chek)</span>
                      </dt>
                      <dd className="tabular">
                        {formatAmount(row.amount)} {currency}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>

          {/* --- Kassirlar (ADMIN) --- */}
          {isAdmin && summary.cashiers.length > 0 ? (
            <div className="bg-background rounded-lg border p-3">
              <h3 className="mb-2 text-sm font-semibold">Kassirlar bo&apos;yicha</h3>
              <dl className="grid gap-1.5 text-sm sm:grid-cols-2">
                {summary.cashiers.map((row) => (
                  <div
                    key={row.userId ?? "none"}
                    className="flex justify-between gap-2"
                  >
                    <dt className="text-muted-foreground">
                      {row.name}
                      <span className="ms-1 text-xs">({row.count} chek)</span>
                    </dt>
                    <dd className="tabular">
                      {formatAmount(row.revenue)} {currency}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          {/* --- Eng ko'p sotilganlar --- */}
          <div className="bg-background rounded-lg border">
            <h3 className="flex items-center gap-2 border-b p-3 text-sm font-semibold">
              <TrendingUp className="size-4" />
              Eng ko&apos;p sotilgan tovarlar
            </h3>
            {summary.topProducts.length === 0 ? (
              <p className="text-muted-foreground p-6 text-center text-sm">
                Bu oraliqda sotuv yo&apos;q
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tovar</TableHead>
                    <TableHead className="text-end">Soni</TableHead>
                    <TableHead className="text-end">Tushum</TableHead>
                    <TableHead className="text-end">Foyda</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.topProducts.map((row) => (
                    <TableRow key={row.productId}>
                      <TableCell>
                        <div className="font-medium">{row.name}</div>
                        <div className="text-muted-foreground font-mono text-xs">
                          {row.barcode}
                        </div>
                      </TableCell>
                      <TableCell className="tabular text-end font-medium">
                        {row.quantity}
                      </TableCell>
                      <TableCell className="tabular text-end">
                        {formatAmount(row.revenue)}
                      </TableCell>
                      <TableCell className="tabular text-end">
                        {formatAmount(row.profit)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* --- Cheklar tarixi --- */}
          <div className="bg-background rounded-lg border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
              <h3 className="text-sm font-semibold">
                Cheklar tarixi ({sales.length})
              </h3>
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void findReceipt();
                }}
              >
                <Input
                  value={receiptSearch}
                  inputMode="numeric"
                  placeholder="Chek raqami"
                  aria-label="Chek raqami"
                  className="h-9 w-32"
                  onChange={(event) =>
                    setReceiptSearch(
                      event.target.value.replace(/\D/g, "").slice(0, 9),
                    )
                  }
                />
                <Button type="submit" variant="outline" size="sm" className="h-9">
                  Topish
                </Button>
              </form>
            </div>
            {sales.length === 0 ? (
              <p className="text-muted-foreground p-6 text-center text-sm">
                Bu oraliqda chek yo&apos;q
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Chek</TableHead>
                    <TableHead>Vaqt</TableHead>
                    <TableHead>Kassir</TableHead>
                    <TableHead>Tovarlar</TableHead>
                    <TableHead className="text-end">Summa</TableHead>
                    <TableHead className="w-44" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="tabular font-medium">
                        #{sale.receiptNumber}
                        {sale.returnStatus !== "NONE" ? (
                          <Badge variant="destructive" className="mt-1 block w-fit">
                            {sale.returnStatus === "FULL"
                              ? "Qaytarilgan"
                              : "Qisman"}
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(sale.createdAt)}
                      </TableCell>
                      <TableCell>{sale.user?.name ?? "-"}</TableCell>
                      <TableCell className="text-muted-foreground max-w-72 truncate text-xs">
                        {sale.items
                          .map((item) => `${item.productName} x${item.quantity}`)
                          .join(", ")}
                      </TableCell>
                      <TableCell className="tabular text-end font-medium">
                        {formatAmount(sale.finalAmount)}
                        {sale.returnStatus !== "NONE" ? (
                          <div className="text-destructive text-xs">
                            -{formatAmount(sale.returnedAmount)}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOpenSale(sale)}
                        >
                          Chek
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="ms-2"
                          disabled={sale.returnStatus === "FULL"}
                          onClick={() => setReturnSale(sale)}
                        >
                          Vozvrat
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      ) : null}

      <SaleDialog
        sale={openSale}
        settings={settings}
        onClose={() => setOpenSale(null)}
        onReturn={(sale) => {
          setOpenSale(null);
          setReturnSale(sale);
        }}
      />

      <ReturnDialog
        sale={returnSale}
        currency={currency}
        onClose={() => setReturnSale(null)}
        onReturned={() => setRetryToken((n) => n + 1)}
      />
    </div>
  );
}

function ErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-destructive text-sm">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        Qayta urinish
      </Button>
    </div>
  );
}

function Metric({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-background rounded-lg border p-3">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div
        className={
          accent
            ? "tabular text-primary mt-1 text-2xl font-bold"
            : "tabular mt-1 text-2xl font-bold"
        }
      >
        {value}
      </div>
    </div>
  );
}

function TenderRow({
  label,
  value,
  currency,
}: {
  label: string;
  value: string;
  currency: string;
}) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular">
        {formatAmount(value)} {currency}
      </dd>
    </div>
  );
}
