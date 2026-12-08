"use client";

import { Delete, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { YunuLogo } from "@/components/brand/yunu-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { unlockAudio } from "@/lib/beep";
import { DEMO_USERS, IS_DEMO } from "@/lib/demo";
import { useAuthStore } from "@/store/auth-store";

const PIN_LENGTH = 4;
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** PIN-kod bilan kirish ekrani. */
export function PinLogin() {
  const [pin, setPin] = useState("");
  const login = useAuthStore((state) => state.login);
  const pending = useAuthStore((state) => state.pending);
  const error = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);

  const submit = useCallback(
    async (value: string) => {
      // Ovoz kontekstini foydalanuvchi harakati ichida ochib qo'yamiz,
      // keyin kassada beep ishlashi uchun.
      unlockAudio();

      const success = await login(value);
      if (!success) setPin("");
    },
    [login],
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (pending) return;
      clearError();

      setPin((current) => {
        if (current.length >= PIN_LENGTH) return current;
        const next = current + digit;
        if (next.length === PIN_LENGTH) void submit(next);
        return next;
      });
    },
    [clearError, pending, submit],
  );

  const removeDigit = useCallback(() => {
    clearError();
    setPin((current) => current.slice(0, -1));
  }, [clearError]);

  // Jismoniy klaviatura bilan ham kiritish mumkin bo'lsin.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key >= "0" && event.key <= "9") {
        event.preventDefault();
        appendDigit(event.key);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        removeDigit();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [appendDigit, removeDigit]);

  return (
    <div className="yunu-login-bg flex min-h-full flex-1 flex-col items-center justify-center gap-7 p-4">
      {/* Brend belgisi - kirish ekranining markazida */}
      <YunuLogo priority />

      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-base font-medium">
            Kassaga kirish
          </CardTitle>
          <CardDescription>PIN-kodni kiriting</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* PIN ko'rsatkichi */}
          <div className="flex justify-center gap-3" aria-live="polite">
            {Array.from({ length: PIN_LENGTH }).map((_, index) => (
              <span
                key={index}
                className={
                  index < pin.length
                    ? "bg-primary size-4 rounded-full"
                    : "bg-muted border-input size-4 rounded-full border"
                }
              />
            ))}
          </div>

          <p
            className={
              error
                ? "text-destructive min-h-5 text-center text-sm"
                : "text-muted-foreground min-h-5 text-center text-sm"
            }
            role={error ? "alert" : undefined}
          >
            {pending ? "Tekshirilmoqda..." : (error ?? "")}
          </p>

          <div className="grid grid-cols-3 gap-2">
            {KEYPAD.map((digit) => (
              <Button
                key={digit}
                variant="outline"
                size="lg"
                className="h-14 text-xl"
                disabled={pending}
                onClick={() => appendDigit(digit)}
              >
                {digit}
              </Button>
            ))}

            <Button
              variant="ghost"
              size="lg"
              className="h-14"
              disabled={pending || pin.length === 0}
              onClick={removeDigit}
              aria-label="O'chirish"
            >
              <Delete className="size-5" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="h-14 text-xl"
              disabled={pending}
              onClick={() => appendDigit("0")}
            >
              0
            </Button>

            <Button
              size="lg"
              className="h-14"
              disabled={pending || pin.length !== PIN_LENGTH}
              onClick={() => void submit(pin)}
            >
              {pending ? <LoaderCircle className="size-5 animate-spin" /> : "Kirish"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {IS_DEMO ? <DemoQuickLogin disabled={pending} onPick={submit} /> : null}
    </div>
  );
}

/**
 * Demo uchun tez kirish: PIN-kodlar ochiq ko'rsatiladi va bitta bosishda
 * kiriladi. Faqat `NEXT_PUBLIC_DEMO_MODE=true` bo'lganda chiqadi - haqiqiy
 * do'konda PIN-kodlar hech qayerda ko'rinmaydi.
 */
function DemoQuickLogin({
  disabled,
  onPick,
}: {
  disabled: boolean;
  onPick: (pin: string) => Promise<void>;
}) {
  return (
    <div className="w-full max-w-sm space-y-2 text-center">
      <p className="text-sm text-white/80">
        Demo: rolni tanlang (PIN-kodlar ochiq)
      </p>
      <div className="grid grid-cols-2 gap-2">
        {DEMO_USERS.map((user) => (
          <Button
            key={user.pinCode}
            variant="secondary"
            className="h-12 flex-col gap-0"
            disabled={disabled}
            onClick={() => void onPick(user.pinCode)}
          >
            <span className="font-semibold">{user.name}</span>
            <span className="text-muted-foreground text-xs">
              PIN {user.pinCode}
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}
