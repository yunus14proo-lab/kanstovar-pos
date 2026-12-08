"use client";

import { LoaderCircle, ScanLine } from "lucide-react";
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
import { useScanner } from "@/hooks/use-scanner";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { fromMinor, toMinor } from "@/lib/money-client";
import type { ProductDto } from "@/lib/serializers";

type ProductDialogProps = {
  /** `null` - yopiq, "new" - yangi tovar, aks holda tahrirlash. */
  target: ProductDto | "new" | null;
  onClose: () => void;
  onSaved: () => void;
};

type FormState = {
  name: string;
  barcode: string;
  category: string;
  costMinor: number;
  sellMinor: number;
  stockQty: string;
  minStockAlert: string;
  unitType: "PIECE" | "PACK";
  packSize: string;
};

function initialState(target: ProductDto | "new"): FormState {
  if (target === "new") {
    return {
      name: "",
      barcode: "",
      category: "",
      costMinor: 0,
      sellMinor: 0,
      stockQty: "0",
      minStockAlert: "5",
      unitType: "PIECE",
      packSize: "1",
    };
  }

  return {
    name: target.name,
    barcode: target.barcode,
    category: target.category,
    costMinor: toMinor(target.costPrice),
    sellMinor: toMinor(target.sellPrice),
    stockQty: String(target.stockQty),
    minStockAlert: String(target.minStockAlert),
    unitType: target.unitType,
    packSize: String(target.packSize),
  };
}

export function ProductDialog({ target, onClose, onSaved }: ProductDialogProps) {
  const open = target !== null;
  const isNew = target === "new";

  const [form, setForm] = useState<FormState>(() =>
    initialState(target ?? "new"),
  );
  const [formKey, setFormKey] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // Dialog ochilganda formani nishonga moslaymiz (render paytida, effect emas).
  const currentKey = target === null ? "" : isNew ? "new" : target.id;
  if (currentKey !== formKey) {
    setFormKey(currentKey);
    if (target !== null) setForm(initialState(target));
  }

  // Shtrix-kodni skaner bilan kiritish.
  const handleScan = useCallback((code: string) => {
    setForm((current) => ({ ...current, barcode: code }));
    toast.success("Shtrix-kod o'qildi", { description: code });
  }, []);

  useScanner({ enabled: open, onScan: handleScan });

  const save = useCallback(async () => {
    if (form.name.trim() === "" || form.category.trim() === "") {
      toast.error("Nomi va kategoriyasi to'ldirilishi kerak");
      return;
    }

    setSaving(true);
    try {
      const base = {
        name: form.name.trim(),
        category: form.category.trim(),
        costPrice: fromMinor(form.costMinor),
        sellPrice: fromMinor(form.sellMinor),
        minStockAlert: Number(form.minStockAlert) || 0,
        unitType: form.unitType,
        packSize: Number(form.packSize) || 1,
        ...(form.barcode.trim() === "" ? {} : { barcode: form.barcode.trim() }),
      };

      if (isNew) {
        await apiFetch("/api/products", {
          method: "POST",
          body: JSON.stringify({
            ...base,
            stockQty: Number(form.stockQty) || 0,
          }),
        });
        toast.success("Tovar qo'shildi");
      } else {
        // Diqqat: `stockQty` bu yerda yuborilmaydi - qoldiq faqat kirim va
        // tuzatish orqali o'zgaradi, shunda har o'zgarishning izi qoladi.
        await apiFetch(`/api/products/${(target as ProductDto).id}`, {
          method: "PATCH",
          body: JSON.stringify(base),
        });
        toast.success("Tovar yangilandi");
      }

      onSaved();
      onClose();
    } catch (error) {
      toast.error("Saqlanmadi", { description: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }, [form, isNew, onClose, onSaved, target]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? "Yangi tovar" : "Tovarni tahrirlash"}</DialogTitle>
          <DialogDescription>
            {isNew
              ? "Shtrix-kod bo'sh qoldirilsa, ichki EAN-13 avtomatik yaratiladi."
              : "Qoldiq bu yerda o'zgartirilmaydi - buning uchun Kirim yoki Tuzatish."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="p-name">Nomi</Label>
            <Input
              id="p-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="p-barcode" className="flex items-center gap-2">
              <ScanLine className="text-primary size-4" />
              Shtrix-kod (skanerlasangiz shu yerga tushadi)
            </Label>
            <Input
              id="p-barcode"
              value={form.barcode}
              inputMode="numeric"
              className="font-mono tabular"
              placeholder={isNew ? "bo'sh qoldirsangiz avtomatik" : ""}
              onChange={(e) => setForm({ ...form, barcode: e.target.value })}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="p-category">Kategoriya</Label>
            <Input
              id="p-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="p-cost">Kelish narxi</Label>
              <MoneyInput
                id="p-cost"
                minor={form.costMinor}
                onChange={(minor) => setForm({ ...form, costMinor: minor })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-sell">Sotish narxi</Label>
              <MoneyInput
                id="p-sell"
                minor={form.sellMinor}
                onChange={(minor) => setForm({ ...form, sellMinor: minor })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {isNew ? (
              <div className="grid gap-1.5">
                <Label htmlFor="p-stock">Boshlang&apos;ich qoldiq</Label>
                <Input
                  id="p-stock"
                  value={form.stockQty}
                  inputMode="numeric"
                  className="tabular"
                  onChange={(e) =>
                    setForm({
                      ...form,
                      stockQty: e.target.value.replace(/\D/g, ""),
                    })
                  }
                />
              </div>
            ) : null}

            <div className="grid gap-1.5">
              <Label htmlFor="p-min">Kam qoldiq ogohlantirishi</Label>
              <Input
                id="p-min"
                value={form.minStockAlert}
                inputMode="numeric"
                className="tabular"
                onChange={(e) =>
                  setForm({
                    ...form,
                    minStockAlert: e.target.value.replace(/\D/g, ""),
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="p-unit">O&apos;lchov</Label>
              <Select
                value={form.unitType}
                onValueChange={(value) =>
                  setForm({ ...form, unitType: value as "PIECE" | "PACK" })
                }
              >
                <SelectTrigger id="p-unit" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PIECE">Dona</SelectItem>
                  <SelectItem value="PACK">Pachka</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="p-pack">Pachkadagi soni</Label>
              <Input
                id="p-pack"
                value={form.packSize}
                inputMode="numeric"
                className="tabular"
                onChange={(e) =>
                  setForm({
                    ...form,
                    packSize: e.target.value.replace(/\D/g, ""),
                  })
                }
              />
            </div>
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
