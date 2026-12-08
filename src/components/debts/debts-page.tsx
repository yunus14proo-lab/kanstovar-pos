"use client";

import { LoaderCircle, Search, UserRoundPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { CustomerCard } from "@/components/debts/customer-card";
import { CustomerDialog } from "@/components/debts/customer-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  apiFetchWithRetry,
  errorMessage,
  READ_RETRY_CODES,
} from "@/lib/api-client";
import type { CustomerDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings-store";

type CustomerRow = CustomerDto & { lastDebtAt: string | null };

/** O'qish so'rovi: baza uyg'onayotgan bo'lsa qayta urinadi. */
function readJson<T>(path: string): Promise<T> {
  return apiFetchWithRetry<T>(path, { method: "GET" }, undefined, READ_RETRY_CODES);
}

export function DebtsPage() {
  const currency = useSettingsStore(
    (state) => state.settings?.currency ?? "so'm",
  );

  const [query, setQuery] = useState("");
  const [withDebtOnly, setWithDebtOnly] = useState(true);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [editing, setEditing] = useState<CustomerDto | "new" | null>(null);
  const [openCustomerId, setOpenCustomerId] = useState<string | null>(null);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: "200" });
        if (query.trim() !== "") params.set("q", query.trim());
        if (withDebtOnly) params.set("withDebt", "true");

        const data = await readJson<{ data: CustomerRow[] }>(
          `/api/customers?${params.toString()}`,
        );

        if (!cancelled) {
          setRows(data.data);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setRows([]);
          setError(errorMessage(caught));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, reloadToken, withDebtOnly]);

  const totalDebt = rows.reduce((sum, row) => sum + Number(row.totalDebt), 0);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="text-muted-foreground absolute start-3 top-2.5 size-4" />
          <Input
            value={query}
            placeholder="Ism yoki telefon bo'yicha qidirish"
            className="ps-9"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <Button
          variant={withDebtOnly ? "default" : "outline"}
          onClick={() => setWithDebtOnly((value) => !value)}
        >
          Faqat qarzdorlar
        </Button>

        <Button onClick={() => setEditing("new")}>
          <UserRoundPlus className="size-4" />
          Yangi mijoz
        </Button>
      </div>

      <div className="bg-background flex flex-wrap items-baseline justify-between gap-2 rounded-lg border p-3">
        <span className="text-muted-foreground text-sm">
          {rows.length} ta mijoz
        </span>
        <span className="text-sm">
          Jami qarz:{" "}
          <span className="tabular text-destructive text-lg font-bold">
            {formatAmount(totalDebt)} {currency}
          </span>
        </span>
      </div>

      <div className="bg-background flex-1 overflow-auto rounded-lg border">
        {loading ? (
          <div className="flex justify-center p-10">
            <LoaderCircle className="text-muted-foreground size-6 animate-spin" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-destructive text-sm">{error}</p>
            <Button variant="outline" onClick={reload}>
              Qayta urinish
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground p-8 text-center text-sm">
            {withDebtOnly ? "Qarzdor mijoz yo'q" : "Mijoz topilmadi"}
          </p>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0 z-10">
              <TableRow>
                <TableHead>Mijoz</TableHead>
                <TableHead>Telefon</TableHead>
                <TableHead className="text-end">Qarzi</TableHead>
                <TableHead>Oxirgi harakat</TableHead>
                <TableHead className="w-44 text-end">Amallar</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {rows.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell className="font-medium">
                    {customer.fullName}
                    {customer.notes ? (
                      <div className="text-muted-foreground max-w-64 truncate text-xs">
                        {customer.notes}
                      </div>
                    ) : null}
                  </TableCell>

                  <TableCell className="tabular">{customer.phone}</TableCell>

                  <TableCell className="text-end">
                    <span
                      className={
                        Number(customer.totalDebt) > 0
                          ? "tabular text-destructive font-semibold"
                          : "tabular text-muted-foreground"
                      }
                    >
                      {formatAmount(customer.totalDebt)}
                    </span>
                  </TableCell>

                  <TableCell className="text-muted-foreground text-xs">
                    {customer.lastDebtAt
                      ? formatDateTime(customer.lastDebtAt)
                      : "-"}
                  </TableCell>

                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        onClick={() => setOpenCustomerId(customer.id)}
                      >
                        Qarz kartasi
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(customer)}
                      >
                        Tahrirlash
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <CustomerDialog
        target={editing}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
      <CustomerCard
        customerId={openCustomerId}
        currency={currency}
        onClose={() => setOpenCustomerId(null)}
        onChanged={reload}
      />
    </div>
  );
}
