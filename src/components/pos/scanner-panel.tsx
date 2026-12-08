"use client";

import { Loader2, ScanLine, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ScannerStats } from "@/hooks/use-scanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { normalizeBarcode } from "@/lib/barcode";
import type { ProductDto } from "@/lib/serializers";
import { DEFAULT_SCAN_CONFIG, looksLikeBarcode } from "@/lib/scanner";
import { formatAmount } from "@/lib/utils";

type ScannerPanelProps = {
  /** Kodni skaner navbatiga qo'yadi. */
  onSubmitCode: (code: string) => boolean;
  /** Qidiruv natijasidan tanlangan tovar. */
  onPickProduct: (product: ProductDto) => void;
  /** Global tinglovchi buferi (ekranda ko'rsatish uchun). */
  bufferPreview: string;
  currency: string;
  stats: ScannerStats;
};

const SEARCH_DEBOUNCE_MS = 250;
/** Skaner Enter yubormasa, input shu vaqtdan keyin o'zi yopiladi. */
const INPUT_IDLE_COMMIT_MS = 280;
/**
 * Yarim qolgan yozuv shu vaqtdan keyin tozalanadi.
 *
 * Masalan kassir tasodifan bir-ikki tugmani bosib qo'ysa, o'sha belgilar
 * maydonda qolib, keyingi skanerlashning boshiga yopishib ketardi va kod
 * "topilmadi" bo'lardi. Skanerning o'zi kodni millisekundlarda teradi,
 * shuning uchun 2 soniya kutish uning ishiga xalaqit bermaydi.
 */
const STALE_CLEAR_MS = 2000;

export function ScannerPanel({
  onSubmitCode,
  onPickProduct,
  bufferPreview,
  currency,
  stats,
}: ScannerPanelProps) {
  const scannerInputRef = useRef<HTMLInputElement>(null);
  const [scannerValue, setScannerValue] = useState("");
  const idleTimerRef = useRef<number | null>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductDto[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  /**
   * Skaner maydonini fokuslaydi - lekin faqat sichqoncha/klaviaturali
   * qurilmada. Telefon va planshetda (`pointer: coarse`) fokus ekran
   * klaviaturasini ochadi: maydon har safar o'zini qayta fokuslasa,
   * klaviatura yopilmay qolardi. Bluetooth skaner telefonda ham ishlaydi -
   * uni global tinglovchi (`useScanner`) fokussiz ushlab oladi.
   */
  const focusScanner = useCallback(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    scannerInputRef.current?.focus();
  }, []);

  // Skaner inputi doimo tayyor turishi kerak.
  useEffect(() => {
    focusScanner();
    window.addEventListener("focus", focusScanner);
    return () => window.removeEventListener("focus", focusScanner);
  }, [focusScanner]);

  const commitScannerValue = useCallback(
    (raw: string) => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }

      const code = normalizeBarcode(raw);
      setScannerValue("");

      if (code.length < DEFAULT_SCAN_CONFIG.minLength) return;
      onSubmitCode(code);
    },
    [onSubmitCode],
  );

  /**
   * Skaner inputi o'zgarganda: Enter yubormaydigan skanerlar uchun
   * belgilar to'xtagach kodni o'zi yopadi.
   */
  const handleScannerChange = useCallback(
    (value: string) => {
      setScannerValue(value);

      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }

      if (value === "") {
        idleTimerRef.current = null;
        return;
      }

      // Shtrix-kodga o'xshamasa - yarim qolgan yozuv deb hisoblab tozalaymiz.
      if (!looksLikeBarcode(value)) {
        idleTimerRef.current = window.setTimeout(() => {
          idleTimerRef.current = null;
          setScannerValue("");
        }, STALE_CLEAR_MS);
        return;
      }

      idleTimerRef.current = window.setTimeout(() => {
        idleTimerRef.current = null;
        commitScannerValue(value);
      }, INPUT_IDLE_COMMIT_MS);
    },
    [commitScannerValue],
  );

  // Qo'lda qidirish (debounce bilan).
  // Diqqat: setState faqat timeout ichida - effect tanasida sinxron
  // chaqirilsa, React kaskad render ogohlantirishini beradi.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setSearching(true);

      try {
        const data = await apiFetch<{ data: ProductDto[] }>(
          `/api/products?q=${encodeURIComponent(trimmed)}&limit=8`,
        );
        if (!cancelled) {
          setResults(data.data);
          setSearchError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setResults([]);
          setSearchError(errorMessage(error));
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  // Qisqa so'rovda eski natijalar ko'rinmasligi kerak (state'ni effect
  // ichida tozalash o'rniga render paytida filtrlaymiz).
  const visibleResults = query.trim().length < 2 ? [] : results;

  const pick = useCallback(
    (product: ProductDto) => {
      onPickProduct(product);
      setQuery("");
      setResults([]);
      focusScanner();
    },
    [focusScanner, onPickProduct],
  );

  return (
    <div className="bg-background space-y-3 rounded-lg border p-3">
      {/* --- Skaner maydoni --- */}
      <div className="space-y-1.5">
        <label
          htmlFor="scanner-input"
          className="flex items-center gap-2 text-sm font-medium"
        >
          <ScanLine className="text-primary size-4" />
          Skaner (shtrix-kodni o&apos;qitib yuboring)

          <span className="ms-auto flex items-center gap-2 font-normal">
            <span
              className={
                stats.busy
                  ? "bg-warning size-2 animate-pulse rounded-full"
                  : "bg-success size-2 rounded-full"
              }
              aria-hidden
            />
            <span className="text-muted-foreground text-xs">
              {stats.busy ? "o'qilmoqda" : "tayyor"}
              {stats.queued > 0 ? ` - navbatda ${stats.queued}` : ""}
            </span>
            {stats.captured > 0 ? (
              <Badge variant="secondary" className="tabular">
                {stats.captured} skanerlandi
              </Badge>
            ) : null}
          </span>
        </label>

        <Input
          id="scanner-input"
          ref={scannerInputRef}
          value={scannerValue}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          placeholder="Shu maydon doimo tayyor turadi"
          className="h-12 font-mono text-lg tabular"
          onChange={(event) => handleScannerChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitScannerValue(event.currentTarget.value);
            }
          }}
          onBlur={() => {
            // Fokus boshqa inputga ketmasa, qaytarib olamiz.
            window.setTimeout(() => {
              const active = document.activeElement;
              const isInput =
                active instanceof HTMLElement &&
                (active.tagName === "INPUT" ||
                  active.tagName === "TEXTAREA" ||
                  active.tagName === "SELECT" ||
                  active.getAttribute("role") === "combobox");
              if (!isInput) focusScanner();
            }, 0);
          }}
        />

        {bufferPreview ? (
          <p className="text-muted-foreground font-mono text-xs">
            Fokusdan tashqari o&apos;qilmoqda: {bufferPreview}
          </p>
        ) : null}
      </div>

      {/* --- Qo'lda qidirish --- */}
      <div className="space-y-1.5">
        <label
          htmlFor="product-search"
          className="flex items-center gap-2 text-sm font-medium"
        >
          <Search className="text-muted-foreground size-4" />
          Qo&apos;lda qidirish (nom yoki shtrix-kod)
        </label>

        <div className="relative">
          <Input
            id="product-search"
            value={query}
            autoComplete="off"
            placeholder="Masalan: ruchka"
            className="h-10 pe-9"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();

              // Shtrix-kod terilgan bo'lsa - skaner sifatida qabul qilamiz.
              if (looksLikeBarcode(query)) {
                onSubmitCode(normalizeBarcode(query));
                setQuery("");
                focusScanner();
                return;
              }

              // Aks holda birinchi natijani qo'shamiz.
              if (visibleResults.length > 0) pick(visibleResults[0]);
            }}
          />

          {query ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute end-1 top-1"
              onClick={() => {
                setQuery("");
                focusScanner();
              }}
              aria-label="Qidiruvni tozalash"
            >
              <X className="size-4" />
            </Button>
          ) : null}

          {searching ? (
            <Loader2 className="text-muted-foreground absolute end-10 top-3 size-4 animate-spin" />
          ) : null}
        </div>

        {searchError ? (
          <p className="text-destructive text-xs">{searchError}</p>
        ) : null}

        {visibleResults.length > 0 ? (
          <ul className="divide-y rounded-md border">
            {visibleResults.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  className="hover:bg-accent flex w-full items-center gap-3 px-3 py-2 text-start text-sm"
                  onClick={() => pick(product)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {product.name}
                    </span>
                    <span className="text-muted-foreground block font-mono text-xs">
                      {product.barcode}
                    </span>
                  </span>
                  <span className="tabular text-end">
                    <span className="block font-medium">
                      {formatAmount(product.sellPrice)} {currency}
                    </span>
                    <span
                      className={
                        product.stockQty <= 0
                          ? "text-destructive block text-xs"
                          : "text-muted-foreground block text-xs"
                      }
                    >
                      qoldiq: {product.stockQty}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
