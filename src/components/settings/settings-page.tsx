"use client";

import {
  CheckCircle2,
  LoaderCircle,
  OctagonX,
  Printer,
  Save,
  Send,
} from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { IS_DEMO } from "@/lib/demo";
import type { StoreSettingsDto } from "@/lib/serializers";
import { useSettingsStore } from "@/store/settings-store";

type ReceiptWidth = "58mm" | "80mm";

type FormState = {
  storeName: string;
  address: string;
  phone: string;
  receiptFooter: string;
  currency: string;
  receiptWidth: ReceiptWidth;
  allowNegativeStock: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  autoReportEnabled: boolean;
  autoReportHour: number;
  autoReportMinute: number;
  timezone: string;
};

function toForm(settings: StoreSettingsDto): FormState {
  return {
    storeName: settings.storeName,
    address: settings.address ?? "",
    phone: settings.phone ?? "",
    receiptFooter: settings.receiptFooter ?? "",
    currency: settings.currency,
    receiptWidth: settings.receiptWidth === "80mm" ? "80mm" : "58mm",
    allowNegativeStock: settings.allowNegativeStock,
    telegramBotToken: settings.telegramBotToken ?? "",
    telegramChatId: settings.telegramChatId ?? "",
    autoReportEnabled: settings.autoReportEnabled,
    autoReportHour: settings.autoReportHour,
    autoReportMinute: settings.autoReportMinute,
    timezone: settings.timezone,
  };
}

type SendState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; message: string }
  | { kind: "error"; message: string };

export function SettingsPage() {
  const settings = useSettingsStore((state) => state.settings);
  const setSettings = useSettingsStore((state) => state.setSettings);

  const [form, setForm] = useState<FormState | null>(
    settings ? toForm(settings) : null,
  );
  const [seenId, setSeenId] = useState<string | null>(settings?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [send, setSend] = useState<SendState>({ kind: "idle" });

  // Sozlamalar keyinroq yuklansa, formani to'ldiramiz (render paytida).
  if (settings && settings.id !== seenId) {
    setSeenId(settings.id);
    setForm(toForm(settings));
  }

  const save = useCallback(async () => {
    if (!form) return;

    if (form.storeName.trim() === "" || form.currency.trim() === "") {
      toast.error("Do'kon nomi va valyuta bo'sh bo'lmasligi kerak");
      return;
    }

    setSaving(true);
    try {
      const updated = await apiFetch<StoreSettingsDto>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({
          storeName: form.storeName.trim(),
          address: form.address.trim() === "" ? null : form.address.trim(),
          phone: form.phone.trim() === "" ? null : form.phone.trim(),
          receiptFooter:
            form.receiptFooter.trim() === "" ? null : form.receiptFooter.trim(),
          currency: form.currency.trim(),
          receiptWidth: form.receiptWidth,
          allowNegativeStock: form.allowNegativeStock,
          telegramBotToken:
            form.telegramBotToken.trim() === ""
              ? null
              : form.telegramBotToken.trim(),
          telegramChatId:
            form.telegramChatId.trim() === ""
              ? null
              : form.telegramChatId.trim(),
          autoReportEnabled: form.autoReportEnabled,
          autoReportHour: form.autoReportHour,
          autoReportMinute: form.autoReportMinute,
          timezone: form.timezone.trim(),
        }),
      });

      setSettings(updated);
      setForm(toForm(updated));
      setSend({ kind: "idle" });
      toast.success("Sozlamalar saqlandi");
    } catch (error) {
      toast.error("Saqlanmadi", { description: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }, [form, setSettings]);

  const sendNow = useCallback(async () => {
    setSend({ kind: "sending" });
    try {
      const result = await apiFetch<{ salesCount: number; dateKey: string }>(
        "/api/reports/telegram/send",
        { method: "POST" },
      );
      setSend({
        kind: "done",
        message: `Yuborildi (${result.dateKey}, ${result.salesCount} chek)`,
      });
      toast.success("Hisobot Telegramga yuborildi");
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : errorMessage(error);
      setSend({ kind: "error", message });
      toast.error("Yuborilmadi", { description: message });
    }
  }, []);

  if (!form) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <LoaderCircle className="text-muted-foreground size-8 animate-spin" />
      </div>
    );
  }

  // Saqlanmagan o'zgarish bormi: "Hozir yuborish" saqlangan sozlamalardan
  // foydalanadi, shuning uchun forma o'zgargan bo'lsa tugma o'chiriladi.
  const dirty =
    settings !== null &&
    JSON.stringify(form) !== JSON.stringify(toForm(settings));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4">
      {/* --- Do'kon ma'lumotlari --- */}
      <section className="bg-background space-y-3 rounded-lg border p-4">
        <h2 className="font-semibold">Do&apos;kon ma&apos;lumotlari</h2>
        <p className="text-muted-foreground text-sm">
          Bu ma&apos;lumotlar chekning yuqori qismida chiqadi.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="s-name">Do&apos;kon nomi</Label>
            <Input
              id="s-name"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            />
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="s-address">Manzil</Label>
            <Input
              id="s-address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="s-phone">Telefon</Label>
            <Input
              id="s-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="s-currency">Valyuta</Label>
            <Input
              id="s-currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            />
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="s-footer">Chek ostidagi matn</Label>
            <Input
              id="s-footer"
              value={form.receiptFooter}
              placeholder="Xaridingiz uchun rahmat!"
              onChange={(e) =>
                setForm({ ...form, receiptFooter: e.target.value })
              }
            />
          </div>
        </div>
      </section>

      {/* --- Chek kengligi --- */}
      <section className="bg-background space-y-3 rounded-lg border p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Printer className="size-4" />
          Termoprinter
        </h2>
        <p className="text-muted-foreground text-sm">
          Qog&apos;oz kengligini tanlang - chek shabloni shunga moslashadi.
        </p>

        <div className="flex gap-2">
          {(["58mm", "80mm"] as const).map((width) => (
            <Button
              key={width}
              variant={form.receiptWidth === width ? "default" : "outline"}
              onClick={() => setForm({ ...form, receiptWidth: width })}
            >
              {width}
            </Button>
          ))}
        </div>

        <div className="flex justify-center">
          <ReceiptPreview form={form} />
        </div>
      </section>

      {/* --- Ombor --- */}
      <section className="bg-background space-y-3 rounded-lg border p-4">
        <h2 className="font-semibold">Ombor</h2>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={form.allowNegativeStock}
            onChange={(e) =>
              setForm({ ...form, allowNegativeStock: e.target.checked })
            }
          />
          <span>
            <span className="font-medium">
              Qoldiq yetmasa ham sotishga ruxsat berish
            </span>
            <span className="text-muted-foreground block">
              O&apos;chirilgan bo&apos;lsa, omborda yetmagan tovarni sotib
              bo&apos;lmaydi. Buni yoqsangiz, qoldiq minusga tushishi mumkin.
            </span>
          </span>
        </label>
      </section>

      {/* --- Telegram (demo'da o'chiq) --- */}
      {IS_DEMO ? (
        <section className="bg-background space-y-1 rounded-lg border border-dashed p-4">
          <h2 className="font-semibold">Kechki Telegram hisoboti</h2>
          <p className="text-muted-foreground text-sm">
            Demo rejimida o&apos;chirilgan. Haqiqiy do&apos;konda bu yerda bot
            token, Chat ID va har kuni avtomatik yuborish vaqti sozlanadi.
          </p>
        </section>
      ) : (
        <section className="bg-background space-y-4 rounded-lg border p-4">
          <div>
            <h2 className="font-semibold">Kechki Telegram hisoboti</h2>
            <p className="text-muted-foreground text-sm">
              Token — parol kabi maxfiy, u faqat administratorga ko&apos;rinadi.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="s-token">Bot token</Label>
              <Input
                id="s-token"
                value={form.telegramBotToken}
                placeholder="123456:ABC-DEF..."
                onChange={(e) =>
                  setForm({ ...form, telegramBotToken: e.target.value })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="s-chat">Chat ID</Label>
              <Input
                id="s-chat"
                value={form.telegramChatId}
                placeholder="-1001234567890"
                onChange={(e) =>
                  setForm({ ...form, telegramChatId: e.target.value })
                }
              />
            </div>
          </div>

          <Separator />

          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4"
              checked={form.autoReportEnabled}
              onChange={(e) =>
                setForm({ ...form, autoReportEnabled: e.target.checked })
              }
            />
            <span>
              <span className="font-medium">Har kuni avtomatik yuborilsin</span>
              <span className="text-muted-foreground block">
                Belgilangan vaqtda bugungi hisobot o&apos;zi ketadi. Bir kun
                uchun faqat bir marta yuboriladi.
              </span>
            </span>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="s-hour">Yuborish vaqti (22:00 — 23:59)</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="s-hour"
                  value={String(form.autoReportHour)}
                  inputMode="numeric"
                  className="tabular h-10 w-16 text-center"
                  disabled={!form.autoReportEnabled}
                  onChange={(e) => {
                    const raw = Number(e.target.value.replace(/\D/g, ""));
                    setForm({
                      ...form,
                      autoReportHour: Number.isFinite(raw) ? raw : 23,
                    });
                  }}
                />
                <span className="text-muted-foreground">:</span>
                <Input
                  aria-label="Daqiqa"
                  value={String(form.autoReportMinute).padStart(2, "0")}
                  inputMode="numeric"
                  className="tabular h-10 w-16 text-center"
                  disabled={!form.autoReportEnabled}
                  onChange={(e) => {
                    const raw = Number(e.target.value.replace(/\D/g, ""));
                    setForm({
                      ...form,
                      autoReportMinute: Number.isFinite(raw) ? raw : 0,
                    });
                  }}
                />
              </div>
              {form.autoReportHour < 22 || form.autoReportHour > 23 ? (
                <p className="text-destructive text-xs">
                  Soat 22 yoki 23 bo&apos;lishi kerak
                </p>
              ) : null}
              {form.autoReportMinute > 59 ? (
                <p className="text-destructive text-xs">
                  Daqiqa 0 — 59 oralig&apos;ida
                </p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="s-tz">Vaqt mintaqasi</Label>
              <Input
                id="s-tz"
                value={form.timezone}
                placeholder="Asia/Tashkent"
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
              <p className="text-muted-foreground text-xs">
                &quot;Bugun&quot; qachon tugashini shu belgilaydi.
              </p>
            </div>
          </div>

          {settings?.lastAutoReportDate ? (
            <p className="text-muted-foreground text-xs">
              Oxirgi avtomatik hisobot: {settings.lastAutoReportDate}
            </p>
          ) : null}

          <Separator />

          <div className="space-y-2">
            <Button
              variant="outline"
              disabled={send.kind === "sending" || dirty}
              onClick={() => void sendNow()}
            >
              {send.kind === "sending" ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Hozir yuborish
            </Button>

            {dirty ? (
              <p className="text-muted-foreground text-xs">
                Avval sozlamalarni saqlang — yuborish saqlangan qiymatlardan
                foydalanadi.
              </p>
            ) : null}

            {send.kind === "done" ? (
              <p className="text-success flex items-center gap-1.5 text-sm">
                <CheckCircle2 className="size-4" />
                {send.message}
              </p>
            ) : null}

            {send.kind === "error" ? (
              <p className="text-destructive flex items-start gap-1.5 text-sm">
                <OctagonX className="mt-0.5 size-4 shrink-0" />
                {send.message}
              </p>
            ) : null}

            <p className="text-muted-foreground text-xs">
              Avtomatik yuborish faqat server ishlab turganda bajariladi.
              Kechqurun kompyuter o&apos;chiq bo&apos;lsa, ertalab shu tugma
              bilan qo&apos;lda yuborish mumkin.
            </p>
          </div>
        </section>
      )}

      <Separator />

      <div className="flex justify-end">
        <Button size="lg" onClick={() => void save()} disabled={saving}>
          {saving ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          Saqlash
        </Button>
      </div>
    </div>
  );
}

/** Tanlangan kenglikdagi chek ko'rinishi (ekranda, taxminiy). */
function ReceiptPreview({ form }: { form: FormState }) {
  const is80 = form.receiptWidth === "80mm";

  return (
    <div
      className="bg-muted/40 rounded-md border p-2 font-mono text-[10px] leading-snug"
      style={{ width: is80 ? "80mm" : "58mm" }}
    >
      <div className="text-center">
        <div className="text-[11px] font-bold">
          {form.storeName || "Do'kon"}
        </div>
        {form.address ? <div>{form.address}</div> : null}
        {form.phone ? <div>{form.phone}</div> : null}
      </div>
      <div className="my-1 border-t border-dashed" />
      <div className="flex justify-between">
        <span>Chek</span>
        <span>#1024</span>
      </div>
      <div className="flex justify-between">
        <span>Kassir</span>
        <span>Kassir</span>
      </div>
      <div className="my-1 border-t border-dashed" />
      <div>Ruchka ko&apos;k</div>
      <div className="flex justify-between">
        <span>2 x 2 000</span>
        <span>4 000</span>
      </div>
      <div className="my-1 border-t border-dashed" />
      <div className="flex justify-between font-bold">
        <span>TO&apos;LANDI</span>
        <span>4 000 {form.currency || "so'm"}</span>
      </div>
      {form.receiptFooter ? (
        <>
          <div className="my-1 border-t border-dashed" />
          <div className="text-center">{form.receiptFooter}</div>
        </>
      ) : null}
    </div>
  );
}
