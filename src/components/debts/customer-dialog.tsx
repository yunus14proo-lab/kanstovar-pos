"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useState } from "react";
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
import { Label } from "@/components/ui/label";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { CustomerDto } from "@/lib/serializers";

type CustomerDialogProps = {
  target: CustomerDto | "new" | null;
  onClose: () => void;
  onSaved: () => void;
};

/** Mijoz qo'shish yoki ma'lumotini tahrirlash. */
export function CustomerDialog({
  target,
  onClose,
  onSaved,
}: CustomerDialogProps) {
  const isNew = target === "new";
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [seenKey, setSeenKey] = useState<string>("");

  const key = target === null ? "" : isNew ? "new" : target.id;
  if (key !== seenKey) {
    setSeenKey(key);
    setFullName(target && target !== "new" ? target.fullName : "");
    setPhone(target && target !== "new" ? target.phone : "");
    setNotes(target && target !== "new" ? (target.notes ?? "") : "");
  }

  const save = useCallback(async () => {
    if (fullName.trim() === "" || phone.trim().length < 7) {
      toast.error("Ism va telefon raqam to'ldirilishi kerak");
      return;
    }

    setSaving(true);
    try {
      const body = JSON.stringify({
        fullName: fullName.trim(),
        phone: phone.trim(),
        ...(notes.trim() === "" ? {} : { notes: notes.trim() }),
      });

      if (isNew) {
        await apiFetch("/api/customers", { method: "POST", body });
        toast.success("Mijoz qo'shildi");
      } else {
        await apiFetch(`/api/customers/${(target as CustomerDto).id}`, {
          method: "PATCH",
          body,
        });
        toast.success("Mijoz yangilandi");
      }

      onSaved();
      onClose();
    } catch (error) {
      toast.error("Saqlanmadi", { description: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }, [fullName, isNew, notes, onClose, onSaved, phone, target]);

  return (
    <Dialog open={target !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isNew ? "Yangi mijoz" : "Mijozni tahrirlash"}</DialogTitle>
          <DialogDescription>
            Qarz summasi bu yerda o&apos;zgartirilmaydi - u faqat sotuv va
            to&apos;lov orqali o&apos;zgaradi.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="c-name">Ism familiya</Label>
            <Input
              id="c-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="c-phone">Telefon</Label>
            <Input
              id="c-phone"
              value={phone}
              inputMode="tel"
              placeholder="+998 90 123 45 67"
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="c-notes">Izoh</Label>
            <Input
              id="c-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
