import { NextResponse } from "next/server";
import { getOrCreateUserProfile } from "@/lib/neon-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const profile = await getOrCreateUserProfile();
    if (!profile) {
      return NextResponse.json({ authenticated: false, profile: null });
    }

    const [transactions, sessions] = await Promise.all([
      prisma.paymentTransaction.findMany({
        where: { userId: profile.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.streamSession.findMany({
        where: { userId: profile.id },
        orderBy: { startedAt: "desc" },
        take: 10,
      }),
    ]);

    return NextResponse.json({
      authenticated: true,
      profile,
      transactions,
      sessions,
    });
  } catch (err) {
    console.error("GET /api/me error:", err);
    return NextResponse.json(
      { error: "Failed to load account profile" },
      { status: 500 }
    );
  }
}
