"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { MoneyInput } from "@/components/money-input";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { fromMinor, toMinor } from "@/lib/money-client";
import type { ProductDto } from "@/lib/serializers";
import { formatAmount } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Omborga kirim (PURCHASE)
// ---------------------------------------------------------------------------

type PurchaseDialogProps = {
  product: ProductDto | null;
  currency: string;
  onClose: () => void;
  onSaved: () => void;
};

export function PurchaseDialog({
  product,
  currency,
  onClose,
  onSaved,
}: PurchaseDialogProps) {
  const [quantity, setQuantity] = useState("");
  const [costMinor, setCostMinor] = useState(0);
  const [costMode, setCostMode] = useState<"AVERAGE" | "LAST">("AVERAGE");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [seenId, setSeenId] = useState<string | null>(null);

  // Dialog yangi tovar uchun ochilsa, formani tozalaymiz.
  const currentId = product?.id ?? null;
  if (currentId !== seenId) {
    setSeenId(currentId);
    setQuantity("");
    setNote("");
    setCostMode("AVERAGE");
    setCostMinor(product ? toMinor(product.costPrice) : 0);
  }

  const save = useCallback(async () => {
    if (!product) return;

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error("Miqdor 0 dan katta butun son bo'lishi kerak");
      return;
    }
    if (costMinor <= 0) {
      toast.error("Kelish narxini kiriting");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/stock/purchase", {
        method: "POST",
        body: JSON.stringify({
          items: [
            {
              productId: product.id,
              quantity: qty,
              unitCost: fromMinor(costMinor),
            },
          ],
          costMode,
          ...(note.trim() === "" ? {} : { note: note.trim() }),
        }),
      });

      toast.success("Kirim qilindi", {
        description: `${product.name}: +${qty} dona`,
      });
      onSaved();
      onClose();
    } catch (error) {
      toast.error("Kirim amalga oshmadi", { description: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }, [costMinor, costMode, note, onClose, onSaved, product, quantity]);

  return (
    <Dialog open={product !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Omborga kirim</DialogTitle>
          <DialogDescription>
            {product
              ? `${product.name} - hozirgi qoldiq ${product.stockQty} dona, tannarx ${formatAmount(product.costPrice)} ${currency}`
              : null}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="pu-qty">Miqdor (dona)</Label>
            <Input
              id="pu-qty"
              value={quantity}
              inputMode="numeric"
              className="tabular"
              placeholder="masalan 100"
              onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="pu-cost">Kelish narxi (1 dona)</Label>
            <MoneyInput id="pu-cost" minor={costMinor} onChange={setCostMinor} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="pu-mode">Tannarx hisobi</Label>
            <Select
              value={costMode}
              onValueChange={(value) =>
                setCostMode(value as "AVERAGE" | "LAST")
              }
            >
              <SelectTrigger id="pu-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AVERAGE">
                  O&apos;rtacha tortilgan (tavsiya etiladi)
                </SelectItem>
                <SelectItem value="LAST">Oxirgi kirim narxi</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="pu-note">Izoh</Label>
            <Input
              id="pu-note"
              value={note}
              placeholder="masalan: Toshkent bazasidan"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Bekor qilish
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : null}
            Kirim qilish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Tuzatish / hisobdan chiqarish (ADJUSTMENT yoki RETURN)
// ---------------------------------------------------------------------------

type AdjustDialogProps = {
  product: ProductDto | null;
  onClose: () => void;
  onSaved: () => void;
};

export function AdjustDialog({ product, onClose, onSaved }: AdjustDialogProps) {
  const [direction, setDirection] = useState<"OUT" | "IN">("OUT");
  const [type, setType] = useState<"ADJUSTMENT" | "RETURN">("ADJUSTMENT");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [seenId, setSeenId] = useState<string | null>(null);

  const currentId = product?.id ?? null;
  if (currentId !== seenId) {
    setSeenId(currentId);
    setQuantity("");
    setNote("");
    setDirection("OUT");
    setType("ADJUSTMENT");
  }

  const save = useCallback(async () => {
    if (!product) return;

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error("Miqdor 0 dan katta butun son bo'lishi kerak");
      return;
    }
    if (note.trim() === "") {
      toast.error("Izoh majburiy - nima uchun o'zgartirilayotgani yozilsin");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/stock/adjust", {
        method: "POST",
        body: JSON.stringify({
          productId: product.id,
          quantity: direction === "OUT" ? -qty : qty,
          type,
          note: note.trim(),
        }),
      });

      toast.success("Qoldiq tuzatildi", {
        description: `${product.name}: ${direction === "OUT" ? "-" : "+"}${qty} dona`,
      });
      onSaved();
      onClose();
    } catch (error) {
      toast.error("Tuzatish amalga oshmadi", {
        description: errorMessage(error),
      });
    } finally {
      setSaving(false);
    }
  }, [direction, note, onClose, onSaved, product, quantity, type]);

  return (
    <Dialog open={product !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Qoldiqni tuzatish</DialogTitle>
          <DialogDescription>
            {product
              ? `${product.name} - hozirgi qoldiq ${product.stockQty} dona`
              : null}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={direction === "OUT" ? "default" : "outline"}
              onClick={() => setDirection("OUT")}
            >
              Hisobdan chiqarish
            </Button>
            <Button
              variant={direction === "IN" ? "default" : "outline"}
              onClick={() => setDirection("IN")}
            >
              Qo&apos;shish
            </Button>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ad-type">Sabab turi</Label>
            <Select
              value={type}
              onValueChange={(value) =>
                setType(value as "ADJUSTMENT" | "RETURN")
              }
            >
              <SelectTrigger id="ad-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADJUSTMENT">
                  Tuzatish (yo&apos;qolish, buzilish, sanoq)
                </SelectItem>
                <SelectItem value="RETURN">Qaytarish</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ad-qty">Miqdor (dona)</Label>
            <Input
              id="ad-qty"
              value={quantity}
              inputMode="numeric"
              className="tabular"
              onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ad-note">Izoh (majburiy)</Label>
            <Input
              id="ad-note"
              value={note}
              placeholder="masalan: sanoqda kam chiqdi"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Bekor qilish
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : null}
            Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
