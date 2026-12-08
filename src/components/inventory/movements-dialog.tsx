"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { StockMovementDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";

const TYPE_LABELS: Record<string, string> = {
  PURCHASE: "Kirim",
  SALE: "Sotuv",
  RETURN: "Qaytarish",
  ADJUSTMENT: "Tuzatish",
};

type MovementsDialogProps = {
  /** `null` - yopiq, "all" - barcha harakatlar, aks holda tovar id. */
  target: { productId: string; name: string } | "all" | null;
  currency: string;
  onClose: () => void;
};

export function MovementsDialog({
  target,
  currency,
  onClose,
}: MovementsDialogProps) {
  const [rows, setRows] = useState<StockMovementDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productId = target && target !== "all" ? target.productId : null;
  const open = target !== null;

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    // setState effect tanasida emas, timeout ichida - kaskad renderdan saqlanish.
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const query = productId ? `?productId=${productId}&limit=100` : "?limit=100";
        const data = await apiFetch<{ data: StockMovementDto[] }>(
          `/api/stock/movements${query}`,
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
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, productId]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Ombor harakatlari</DialogTitle>
          <DialogDescription>
            {target && target !== "all"
              ? target.name
              : "Barcha tovarlar bo'yicha oxirgi 100 ta harakat"}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-auto rounded-md border">
          {loading ? (
            <div className="flex justify-center p-8">
              <LoaderCircle className="text-muted-foreground size-6 animate-spin" />
            </div>
          ) : error ? (
            <p className="text-destructive p-6 text-center text-sm">{error}</p>
          ) : rows.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center text-sm">
              Hali harakat yo&apos;q
            </p>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0">
                <TableRow>
                  <TableHead>Sana</TableHead>
                  <TableHead>Tur</TableHead>
                  {target === "all" ? <TableHead>Tovar</TableHead> : null}
                  <TableHead className="text-end">Miqdor</TableHead>
                  <TableHead className="text-end">Tannarx</TableHead>
                  <TableHead>Izoh</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDateTime(row.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          row.type === "SALE"
                            ? "secondary"
                            : row.type === "PURCHASE"
                              ? "default"
                              : "outline"
                        }
                      >
                        {TYPE_LABELS[row.type] ?? row.type}
                      </Badge>
                    </TableCell>
                    {target === "all" ? (
                      <TableCell className="max-w-48 truncate">
                        {row.productName}
                      </TableCell>
                    ) : null}
                    <TableCell
                      className={
                        row.quantity < 0
                          ? "tabular text-destructive text-end font-medium"
                          : "tabular text-end font-medium"
                      }
                    >
                      {row.quantity > 0 ? `+${row.quantity}` : row.quantity}
                    </TableCell>
                    <TableCell className="tabular text-end">
                      {formatAmount(row.unitCost)} {currency}
                    </TableCell>
                    <TableCell className="text-muted-foreground max-w-56 truncate text-xs">
                      {row.note ?? ""}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
