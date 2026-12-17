import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateUserProfile } from "@/lib/neon-auth";
import { confirmTransactionAndCreditMinutes } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

const DemoConfirmSchema = z.object({
  txRef: z.string().min(1),
});

/**
 * Local development sandbox helper so you can verify Flutterwave/Crypto
 * minute crediting against Neon PostgreSQL before entering live API keys.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Disabled in production" }, { status: 403 });
  }

  try {
    const profile = await getOrCreateUserProfile();
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = DemoConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid txRef" }, { status: 400 });
    }

    const tx = await prisma.paymentTransaction.findFirst({
      where: { externalRef: parsed.data.txRef, userId: profile.id },
    });

    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const result = await confirmTransactionAndCreditMinutes({
      externalRef: tx.externalRef,
      providerTxId: `sandbox_${Date.now()}`,
    });

    const updatedProfile = await prisma.userProfile.findUnique({
      where: { id: profile.id },
    });

    return NextResponse.json({
      ok: true,
      alreadyProcessed: result.alreadyProcessed,
      minuteBalance: updatedProfile?.minuteBalance ?? 0,
    });
  } catch (err) {
    console.error("Demo confirm error:", err);
    return NextResponse.json({ error: "Failed to confirm sandbox payment" }, { status: 500 });
  }
}
