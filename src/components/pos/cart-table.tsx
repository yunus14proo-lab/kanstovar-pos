"use client";

import { Minus, Plus, ShoppingCart, Trash2, TriangleAlert } from "lucide-react";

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
import { fromMinor, isValidMoneyInput, toMinor } from "@/lib/money-client";
import { cn, formatAmount } from "@/lib/utils";
import {
  lineSubtotalMinor,
  lineUnitPriceMinor,
  useCartStore,
  type CartLine,
} from "@/store/cart-store";

type CartTableProps = {
  currency: string;
};

export function CartTable({ currency }: CartTableProps) {
  const lines = useCartStore((state) => state.lines);
  const increment = useCartStore((state) => state.increment);
  const decrement = useCartStore((state) => state.decrement);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeLine = useCartStore((state) => state.removeLine);
  const setLinePrice = useCartStore((state) => state.setLinePrice);

  if (lines.length === 0) {
    return (
      <div className="bg-background text-muted-foreground flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border p-10 text-center">
        <ShoppingCart className="size-10 opacity-40" />
        <p className="font-medium">Savat bo&apos;sh</p>
        <p className="text-sm">
          Shtrix-kodni skanerlang yoki tovarni qo&apos;lda qidiring
        </p>
      </div>
    );
  }

  const handlersFor = (line: CartLine) => ({
    line,
    currency,
    onIncrement: () => increment(line.productId),
    onDecrement: () => decrement(line.productId),
    onQuantityChange: (quantity: number) =>
      setQuantity(line.productId, quantity),
    onPriceChange: (minor: number | undefined) =>
      setLinePrice(line.productId, minor),
    onRemove: () => removeLine(line.productId),
  });

  return (
    <>
      {/* Kompyuter va planshet: jadval */}
      <div className="bg-background hidden flex-1 overflow-auto rounded-lg border md:block">
        <Table>
          <TableHeader className="bg-muted/50 sticky top-0 z-10">
            <TableRow>
              <TableHead className="min-w-48">Tovar</TableHead>
              <TableHead className="w-32 text-end">Narx</TableHead>
              <TableHead className="w-36 text-center">Miqdor</TableHead>
              <TableHead className="w-32 text-end">Summa</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>

          <TableBody>
            {lines.map((line) => (
              <CartRow key={line.productId} {...handlersFor(line)} />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Telefon: kartochkalar. Jadvalning 5 ustuni 360-430px ga
          sig'mas edi - "Summa" va o'chirish tugmasi ko'rinmay qolardi. */}
      <ul className="space-y-2 md:hidden" aria-label="Savat">
        {lines.map((line) => (
          <CartCard key={line.productId} {...handlersFor(line)} />
        ))}
      </ul>
    </>
  );
}

type CartRowProps = {
  line: CartLine;
  currency: string;
  onIncrement: () => void;
  onDecrement: () => void;
  onQuantityChange: (quantity: number) => void;
  onPriceChange: (minor: number | undefined) => void;
  onRemove: () => void;
};

function CartRow({
  line,
  currency,
  onIncrement,
  onDecrement,
  onQuantityChange,
  onPriceChange,
  onRemove,
}: CartRowProps) {
  const overstocked = line.quantity > line.stockQty;
  const unitPriceMinor = lineUnitPriceMinor(line);
  const priceEdited = line.overridePriceMinor !== undefined;

  return (
    <TableRow className={overstocked ? "bg-warning/10" : undefined}>
      <TableCell>
        <div className="font-medium">{line.name}</div>
        <div className="text-muted-foreground flex items-center gap-2 font-mono text-xs">
          {line.barcode}
          {line.unitType === "PACK" ? (
            <Badge variant="outline" className="font-sans">
              pachka
            </Badge>
          ) : null}
        </div>
        {overstocked ? (
          <div className="text-warning-foreground bg-warning/30 mt-1 flex w-fit items-center gap-1 rounded px-1.5 py-0.5 text-xs">
            <TriangleAlert className="size-3" />
            Omborda {line.stockQty} dona bor
          </div>
        ) : null}
      </TableCell>

      <TableCell className="text-end">
        <Input
          defaultValue={fromMinor(unitPriceMinor)}
          inputMode="decimal"
          className="tabular h-8 text-end"
          aria-label={`${line.name} narxi`}
          onChange={(event) => {
            const raw = event.target.value;
            if (raw.trim() === "") {
              onPriceChange(undefined);
              return;
            }
            if (isValidMoneyInput(raw)) onPriceChange(toMinor(raw));
          }}
        />
        {priceEdited ? (
          <span className="text-muted-foreground text-xs">
            o&apos;zgartirilgan
          </span>
        ) : null}
      </TableCell>

      <TableCell>
        <div className="flex items-center justify-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={onDecrement}
            aria-label="Bittaga kamaytirish"
          >
            <Minus className="size-3" />
          </Button>

          <Input
            value={String(line.quantity)}
            inputMode="numeric"
            className="tabular h-8 w-14 text-center"
            aria-label={`${line.name} miqdori`}
            onChange={(event) => {
              const next = Number(event.target.value.replace(/\D/g, ""));
              if (Number.isFinite(next)) onQuantityChange(next);
            }}
          />

          <Button
            variant="outline"
            size="icon-sm"
            onClick={onIncrement}
            aria-label="Bittaga oshirish"
          >
            <Plus className="size-3" />
          </Button>
        </div>
      </TableCell>

      <TableCell className="tabular text-end font-medium">
        {formatAmount(fromMinor(lineSubtotalMinor(line)))} {currency}
      </TableCell>

      <TableCell>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive"
          onClick={onRemove}
          aria-label={`${line.name} ni savatdan o'chirish`}
        >
          <Trash2 className="size-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

/**
 * Telefondagi savat qatori.
 *
 * Yuqorida: nom, shtrix-kod va qator summasi. Pastda: narx, miqdor (-/+)
 * va o'chirish. Barcha bosiladigan elementlar 44px - barmoq bilan
 * adashmasdan bosish uchun (jadvaldagi tugmalar 32px edi).
 */
function CartCard({
  line,
  currency,
  onIncrement,
  onDecrement,
  onQuantityChange,
  onPriceChange,
  onRemove,
}: CartRowProps) {
  const overstocked = line.quantity > line.stockQty;
  const unitPriceMinor = lineUnitPriceMinor(line);
  const priceEdited = line.overridePriceMinor !== undefined;

  return (
    <li
      className={cn(
        "bg-background space-y-2.5 rounded-lg border p-3",
        overstocked && "border-warning bg-warning/10",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 font-medium leading-snug">
            {line.name}
          </div>
          <div className="text-muted-foreground mt-0.5 flex items-center gap-2 font-mono text-xs">
            {line.barcode}
            {line.unitType === "PACK" ? (
              <Badge variant="outline" className="font-sans">
                pachka
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="tabular shrink-0 text-end font-semibold">
          {formatAmount(fromMinor(lineSubtotalMinor(line)))}
          <span className="text-muted-foreground ms-1 text-xs font-normal">
            {currency}
          </span>
        </div>
      </div>

      {overstocked ? (
        <div className="text-warning-foreground bg-warning/30 flex w-fit items-center gap-1 rounded px-1.5 py-0.5 text-xs">
          <TriangleAlert className="size-3" />
          Omborda {line.stockQty} dona bor
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Input
            defaultValue={fromMinor(unitPriceMinor)}
            inputMode="decimal"
            className="tabular h-11 text-end"
            aria-label={`${line.name} narxi`}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw.trim() === "") {
                onPriceChange(undefined);
                return;
              }
              if (isValidMoneyInput(raw)) onPriceChange(toMinor(raw));
            }}
          />
          {priceEdited ? (
            <span className="text-muted-foreground text-xs">
              narx o&apos;zgartirilgan
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="outline"
            className="size-11"
            onClick={onDecrement}
            aria-label="Bittaga kamaytirish"
          >
            <Minus className="size-4" />
          </Button>

          <Input
            value={String(line.quantity)}
            inputMode="numeric"
            className="tabular h-11 w-12 px-1 text-center"
            aria-label={`${line.name} miqdori`}
            onChange={(event) => {
              const next = Number(event.target.value.replace(/\D/g, ""));
              if (Number.isFinite(next)) onQuantityChange(next);
            }}
          />

          <Button
            variant="outline"
            className="size-11"
            onClick={onIncrement}
            aria-label="Bittaga oshirish"
          >
            <Plus className="size-4" />
          </Button>
        </div>

        <Button
          variant="ghost"
          className="text-destructive size-11 shrink-0"
          onClick={onRemove}
          aria-label={`${line.name} ni savatdan o'chirish`}
        >
          <Trash2 className="size-5" />
        </Button>
      </div>
    </li>
  );
}
