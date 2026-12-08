import { ReceiptWidth } from "@/generated/prisma/enums";

/**
 * `ReceiptWidth` enum identifikatori raqam bilan boshlanishi mumkin emas,
 * shuning uchun Prisma darajasida u `MM_58` / `MM_80` deb nomlanadi
 * (bazada `@map` orqali "58mm" / "80mm" saqlanadi).
 *
 * API va interfeys esa spetsifikatsiyadagi "58mm" / "80mm" qiymatlari bilan
 * ishlaydi — o'girish aynan shu yerda, chegarada bajariladi.
 */

export const RECEIPT_WIDTH_LABELS = ["58mm", "80mm"] as const;

export type ReceiptWidthLabel = (typeof RECEIPT_WIDTH_LABELS)[number];

const LABEL_TO_ENUM: Record<ReceiptWidthLabel, ReceiptWidth> = {
  "58mm": ReceiptWidth.MM_58,
  "80mm": ReceiptWidth.MM_80,
};

const ENUM_TO_LABEL: Record<ReceiptWidth, ReceiptWidthLabel> = {
  [ReceiptWidth.MM_58]: "58mm",
  [ReceiptWidth.MM_80]: "80mm",
};

export function receiptWidthFromLabel(label: ReceiptWidthLabel): ReceiptWidth {
  return LABEL_TO_ENUM[label];
}

export function receiptWidthToLabel(value: ReceiptWidth): ReceiptWidthLabel {
  return ENUM_TO_LABEL[value];
}
