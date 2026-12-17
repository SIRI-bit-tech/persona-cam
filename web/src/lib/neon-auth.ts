import { cookies } from "next/headers";
import { prisma } from "./prisma";

export interface NeonAuthUser {
  id: string;
  email: string;
  name?: string | null;
}

export function getNeonAuthBaseUrl(): string {
  const url = process.env.NEON_AUTH_BASE_URL;
  if (!url) {
    throw new Error("NEON_AUTH_BASE_URL is not configured");
  }
  return url.replace(/\/$/, "");
}

/**
 * Fetches the active Better Auth session from Neon Managed Better Auth
 * by forwarding the incoming browser cookies.
 */
export async function getNeonSession(): Promise<{
  user: NeonAuthUser | null;
  session: Record<string, unknown> | null;
}> {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!baseUrl) {
    return { user: null, session: null };
  }

  try {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore
      .getAll()
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");

    if (!cookieHeader) {
      return { user: null, session: null };
    }

    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/get-session`, {
      method: "GET",
      headers: {
        cookie: cookieHeader,
        accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return { user: null, session: null };
    }

    const data = await res.json();
    if (!data?.user?.id || !data?.user?.email) {
      return { user: null, session: null };
    }

    return {
      user: {
        id: String(data.user.id),
        email: String(data.user.email),
        name: data.user.name ? String(data.user.name) : null,
      },
      session: data.session ?? null,
    };
  } catch {
    return { user: null, session: null };
  }
}

/**
 * Ensures the signed-in Neon Auth user has a synced UserProfile in PostgreSQL
 * with their initial 5 free trial GPU minutes.
 */
export async function getOrCreateUserProfile() {
  const { user } = await getNeonSession();
  if (!user) return null;

  const existing = await prisma.userProfile.findUnique({
    where: { authUserId: user.id },
  });

  if (existing) return existing;

  return prisma.$transaction(async (tx) => {
    const created = await tx.userProfile.create({
      data: {
        authUserId: user.id,
        email: user.email,
        name: user.name ?? user.email.split("@")[0],
        plan: "FREE",
        minuteBalance: 5,
      },
    });

    await tx.minuteLedger.create({
      data: {
        userId: created.id,
        deltaMinutes: 5,
        reason: "SIGNUP_BONUS",
      },
    });

    return created;
  });
}
