"use client";

import {
  History,
  LoaderCircle,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { MovementsDialog } from "@/components/inventory/movements-dialog";
import { ProductDialog } from "@/components/inventory/product-dialog";
import {
  AdjustDialog,
  PurchaseDialog,
} from "@/components/inventory/stock-dialogs";
import { Badge } from "@/components/ui/badge";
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
import type { ProductDto } from "@/lib/serializers";
import { formatAmount } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings-store";

const PAGE_SIZE = 50;

/** O'qish so'rovi: baza uyg'onayotgan bo'lsa qayta urinadi. */
function readJson<T>(path: string): Promise<T> {
  return apiFetchWithRetry<T>(path, { method: "GET" }, undefined, READ_RETRY_CODES);
}

export function InventoryPage() {
  const currency = useSettingsStore(
    (state) => state.settings?.currency ?? "so'm",
  );

  const [query, setQuery] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  const [rows, setRows] = useState<ProductDto[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<ProductDto | "new" | null>(null);
  const [purchaseFor, setPurchaseFor] = useState<ProductDto | null>(null);
  const [adjustFor, setAdjustFor] = useState<ProductDto | null>(null);
  const [historyFor, setHistoryFor] = useState<
    { productId: string; name: string } | "all" | null
  >(null);

  const reload = useCallback(() => setReloadToken((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;

    // Debounce + setState'ni timeout ichida chaqirish (kaskad renderdan saqlanish).
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          limit: String(PAGE_SIZE),
          page: String(page),
          active: "all",
        });
        if (query.trim() !== "") params.set("q", query.trim());
        if (lowStockOnly) params.set("lowStock", "true");

        const data = await readJson<{
          data: ProductDto[];
          meta: { total: number };
        }>(`/api/products?${params.toString()}`);

        if (!cancelled) {
          setRows(data.data);
          setTotal(data.meta.total);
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
  }, [lowStockOnly, page, query, reloadToken]);

  const lowStockCount = rows.filter((row) => row.isLowStock).length;

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="text-muted-foreground absolute start-3 top-2.5 size-4" />
          <Input
            value={query}
            placeholder="Nom yoki shtrix-kod bo'yicha qidirish"
            className="ps-9"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <Button
          variant={lowStockOnly ? "default" : "outline"}
          onClick={() => {
            setLowStockOnly((value) => !value);
            setPage(1);
          }}
        >
          <TriangleAlert className="size-4" />
          Kam qolganlar
        </Button>

        <Button variant="outline" onClick={() => setHistoryFor("all")}>
          <History className="size-4" />
          Ombor tarixi
        </Button>

        <Button onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Yangi tovar
        </Button>
      </div>

      <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
        <span>Jami: {total} ta tovar</span>
        {lowStockCount > 0 ? (
          <span className="text-warning-foreground bg-warning/30 rounded px-2 py-0.5">
            Shu sahifada {lowStockCount} ta kam qolgan
          </span>
        ) : null}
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
            Tovar topilmadi
          </p>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0 z-10">
              <TableRow>
                <TableHead className="min-w-56">Tovar</TableHead>
                <TableHead className="text-end">Kelish</TableHead>
                <TableHead className="text-end">Sotish</TableHead>
                <TableHead className="text-end">Qoldiq</TableHead>
                <TableHead className="w-64 text-end">Amallar</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {rows.map((product) => (
                <TableRow
                  key={product.id}
                  className={product.isLowStock ? "bg-warning/10" : undefined}
                >
                  <TableCell>
                    <div className="flex items-center gap-2 font-medium">
                      {product.name}
                      {!product.isActive ? (
                        <Badge variant="outline">faol emas</Badge>
                      ) : null}
                    </div>
                    <div className="text-muted-foreground font-mono text-xs">
                      {product.barcode} - {product.category}
                    </div>
                  </TableCell>

                  <TableCell className="tabular text-end">
                    {formatAmount(product.costPrice)}
                  </TableCell>
                  <TableCell className="tabular text-end font-medium">
                    {formatAmount(product.sellPrice)}
                  </TableCell>

                  <TableCell className="text-end">
                    <span
                      className={
                        product.isLowStock
                          ? "tabular text-warning-foreground font-semibold"
                          : "tabular font-medium"
                      }
                    >
                      {product.stockQty}
                    </span>
                    <div className="text-muted-foreground text-xs">
                      min {product.minStockAlert}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPurchaseFor(product)}
                        title="Omborga kirim"
                      >
                        <PackagePlus className="size-4" />
                        Kirim
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setAdjustFor(product)}
                        title="Qoldiqni tuzatish"
                      >
                        <SlidersHorizontal className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          setHistoryFor({
                            productId: product.id,
                            name: product.name,
                          })
                        }
                        title="Harakatlar tarixi"
                      >
                        <History className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditing(product)}
                        title="Tahrirlash"
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {total > PAGE_SIZE ? (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Oldingi
          </Button>
          <span className="text-muted-foreground text-sm tabular">
            {page} / {Math.ceil(total / PAGE_SIZE)}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= Math.ceil(total / PAGE_SIZE)}
            onClick={() => setPage((value) => value + 1)}
          >
            Keyingi
          </Button>
        </div>
      ) : null}

      <ProductDialog
        target={editing}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
      <PurchaseDialog
        product={purchaseFor}
        currency={currency}
        onClose={() => setPurchaseFor(null)}
        onSaved={reload}
      />
      <AdjustDialog
        product={adjustFor}
        onClose={() => setAdjustFor(null)}
        onSaved={reload}
      />
      <MovementsDialog
        target={historyFor}
        currency={currency}
        onClose={() => setHistoryFor(null)}
      />
    </div>
  );
}
