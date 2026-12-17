import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateUserProfile } from "@/lib/neon-auth";
import { prisma } from "@/lib/prisma";

const HeartbeatSchema = z.object({
  sessionId: z.string().min(1),
  action: z.enum(["tick", "end", "timeout"]).default("tick"),
});

export async function POST(req: NextRequest) {
  try {
    const profile = await getOrCreateUserProfile();
    if (!profile) {
      return NextResponse.json({ ok: true, minuteBalance: 5, guest: true });
    }

    const body = await req.json();
    const parsed = HeartbeatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const { sessionId, action } = parsed.data;
    const session = await prisma.streamSession.findFirst({
      where: { id: sessionId, userId: profile.id },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (action === "end" || action === "timeout") {
      await prisma.streamSession.update({
        where: { id: session.id },
        data: {
          status: action === "timeout" ? "TIMED_OUT" : "ENDED",
          endedAt: new Date(),
        },
      });
      return NextResponse.json({
        ok: true,
        status: action === "timeout" ? "TIMED_OUT" : "ENDED",
        minuteBalance: profile.minuteBalance,
      });
    }

    // Deduct 1 GPU minute per 60s active tick
    if (profile.minuteBalance <= 0) {
      await prisma.streamSession.update({
        where: { id: session.id },
        data: { status: "INSUFFICIENT_BALANCE", endedAt: new Date() },
      });
      return NextResponse.json(
        {
          ok: false,
          code: "INSUFFICIENT_BALANCE",
          minuteBalance: 0,
        },
        { status: 402 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.userProfile.update({
        where: { id: profile.id },
        data: { minuteBalance: { decrement: 1 } },
      });

      await tx.streamSession.update({
        where: { id: session.id },
        data: {
          billedMinutes: { increment: 1 },
          lastHeartbeat: new Date(),
        },
      });

      await tx.minuteLedger.create({
        data: {
          userId: profile.id,
          deltaMinutes: -1,
          reason: "SESSION_USAGE",
          referenceId: session.id,
        },
      });

      return updatedUser.minuteBalance;
    });

    return NextResponse.json({
      ok: true,
      minuteBalance: result,
    });
  } catch (err) {
    console.error("Session heartbeat error:", err);
    return NextResponse.json(
      { error: "Failed to record session heartbeat" },
      { status: 500 }
    );
  }
}
