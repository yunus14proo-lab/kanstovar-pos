"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { normalizeBarcode } from "@/lib/barcode";
import {
  createScanBuffer,
  DEFAULT_SCAN_CONFIG,
  isScannableChar,
  type ScanConfig,
} from "@/lib/scanner";

type UseScannerOptions = {
  /** Kirish ekranida yoki modal ochiqligida o'chirib qo'yiladi. */
  enabled: boolean;
  /**
   * Yopilgan har bir kod uchun chaqiriladi. Navbat KETMA-KET ishlaydi:
   * bu funksiya tugamaguncha keyingi kod kutib turadi, shuning uchun
   * so'rov ketayotganda kelgan skanerlash yo'qolmaydi.
   */
  onScan: (code: string) => Promise<void> | void;
  config?: ScanConfig;
};

export type ScannerStats = {
  /** Qabul qilingan kodlar soni. */
  captured: number;
  /** Navbatda kutayotganlar. */
  queued: number;
  /** Hozir qayta ishlanmoqda. */
  busy: boolean;
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function useScanner({
  enabled,
  onScan,
  config = DEFAULT_SCAN_CONFIG,
}: UseScannerOptions) {
  const onScanRef = useRef(onScan);
  const bufferRef = useRef(createScanBuffer(config));
  const queueRef = useRef<string[]>([]);
  const busyRef = useRef(false);

  const [bufferPreview, setBufferPreview] = useState("");
  const [stats, setStats] = useState<ScannerStats>({
    captured: 0,
    queued: 0,
    busy: false,
  });

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const syncStats = useCallback(() => {
    setStats((previous) => ({
      ...previous,
      queued: queueRef.current.length,
      busy: busyRef.current,
    }));
  }, []);

  const drain = useCallback(async () => {
    if (busyRef.current) return;

    busyRef.current = true;
    syncStats();

    try {
      while (queueRef.current.length > 0) {
        const code = queueRef.current.shift();
        syncStats();
        if (code === undefined) break;

        try {
          await onScanRef.current(code);
        } catch (error) {
          // Bitta kod xato bersa ham navbat to'xtamasligi kerak.
          console.error("[scanner] kodni qayta ishlashda xato:", code, error);
        }
      }
    } finally {
      busyRef.current = false;
      syncStats();
    }
  }, [syncStats]);

  /** Kodni navbatga qo'yadi. */
  const submit = useCallback(
    (raw: string) => {
      const code = normalizeBarcode(raw);
      if (code.length < config.minLength) return false;

      queueRef.current.push(code);
      setStats((previous) => ({
        ...previous,
        captured: previous.captured + 1,
        queued: queueRef.current.length,
      }));
      setBufferPreview("");
      void drain();
      return true;
    },
    [config.minLength, drain],
  );

  // --- Global tinglovchi: fokus input'da BO'LMAGANDA ------------------------
  useEffect(() => {
    if (!enabled) return;

    // Bufer obyekti bir marta yaratiladi va o'zgarmaydi, lekin cleanup'da
    // ref'ga murojaat qilmaslik uchun mahalliy o'zgaruvchiga olamiz.
    const buffer = bufferRef.current;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      // Inputlar o'z handler'i bilan ishlaydi (ikki marta qayta ishlamaslik uchun).
      if (isEditableTarget(event.target)) return;

      if (event.key === "Enter") {
        const code = buffer.commit(performance.now());
        if (code) {
          event.preventDefault();
          submit(code);
        }
        return;
      }

      if (isScannableChar(event.key)) {
        buffer.pushChar(event.key, performance.now());
        setBufferPreview(buffer.peek());
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      // Yarim qolgan bufer keyingi yoqilishda aralashib ketmasligi uchun.
      buffer.reset();
    };
  }, [enabled, submit]);

  // --- Enter yubormaydigan skanerlar uchun: bufer o'zi yopiladi -------------
  useEffect(() => {
    if (!enabled) return;

    const buffer = bufferRef.current;

    const interval = window.setInterval(() => {
      const code = buffer.flushIfIdle(performance.now());
      if (code) submit(code);
    }, 60);

    return () => window.clearInterval(interval);
  }, [enabled, submit]);

  return {
    submit,
    // O'chirilgan holatda eski bufer ko'rinmasligi kerak.
    bufferPreview: enabled ? bufferPreview : "",
    stats,
  };
}
