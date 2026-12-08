/**
 * Qisqa ovozli signal (Web Audio).
 *
 * Brauzer AudioContext'ni faqat foydalanuvchi harakatidan keyin ishga
 * tushiradi, shuning uchun kontekst dangasa yaratiladi va birinchi bosishda
 * "resume" qilinadi.
 */

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  if (!context) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }

  if (context.state === "suspended") {
    void context.resume();
  }

  return context;
}

function tone(frequency: number, durationMs: number, volume: number) {
  const ctx = getContext();
  if (!ctx) return;

  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = "square";
  oscillator.frequency.value = frequency;

  // Bosqichli o'chirish - "chirt" etgan ovoz bo'lmasligi uchun.
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + durationMs / 1000 + 0.02);
}

/** Muvaffaqiyatli skanerlash. */
export function beepSuccess() {
  tone(1760, 70, 0.08);
}

/** Tovar topilmadi yoki xato. */
export function beepError() {
  tone(220, 180, 0.1);
}

/** Ogohlantirish (qoldiqdan oshdi). */
export function beepWarning() {
  tone(880, 120, 0.09);
}

/** Birinchi foydalanuvchi harakatida chaqiriladi. */
export function unlockAudio() {
  getContext();
}
