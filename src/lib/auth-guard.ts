import "server-only";

import { cookies } from "next/headers";

import type { UserRole } from "@/generated/prisma/enums";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export type SessionUser = {
  id: string;
  name: string;
  role: UserRole;
};

/**
 * Cookie'dagi sessiyani tekshirib, bazadan xodimni oladi.
 *
 * Har safar bazadan o'qiladi, chunki xodim o'chirilgan yoki `isActive = false`
 * qilingan bo'lsa, eski cookie bilan ishlashda davom etmasligi kerak.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);

  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    select: { id: true, name: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) return null;

  return { id: user.id, name: user.name, role: user.role };
}

/** Sessiya bo'lmasa 401 tashlaydi. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) {
    throw new ApiError(
      401,
      "Tizimga kirish talab qilinadi (PIN-kod bilan kiring)",
      "UNAUTHORIZED",
    );
  }

  return user;
}

/** Faqat ADMIN uchun. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();

  if (user.role !== "ADMIN") {
    throw new ApiError(
      403,
      "Bu amal faqat administrator uchun",
      "FORBIDDEN",
    );
  }

  return user;
}
