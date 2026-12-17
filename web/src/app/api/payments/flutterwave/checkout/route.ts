import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getOrCreateUserProfile } from "@/lib/neon-auth";
import { getPackageByCode } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

const CheckoutSchema = z.object({
  packageCode: z.string().min(1),
  currency: z.enum(["USD", "NGN"]).default("USD"),
});

export async function POST(req: NextRequest) {
  try {
    const profile = await getOrCreateUserProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "Please sign in first to purchase GPU minutes." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
    }

    const pkg = getPackageByCode(parsed.data.packageCode);
    if (!pkg) {
      return NextResponse.json({ error: "Unknown plan or minute pack" }, { status: 404 });
    }

    const amount = parsed.data.currency === "NGN" ? pkg.priceNgn : pkg.priceUsd;
    const txRef = `flw_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    await prisma.paymentTransaction.create({
      data: {
        userId: profile.id,
        provider: "FLUTTERWAVE",
        externalRef: txRef,
        packageCode: pkg.code,
        amount,
        currency: parsed.data.currency,
        minutesGranted: pkg.minutesGranted,
        status: "PENDING",
      },
    });

    const flwSecret = process.env.FLUTTERWAVE_SECRET_KEY;

    // Live Flutterwave Standard Checkout
    if (flwSecret) {
      const flwRes = await fetch("https://api.flutterwave.com/v3/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${flwSecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tx_ref: txRef,
          amount,
          currency: parsed.data.currency,
          redirect_url: `${appUrl}/billing?provider=flutterwave&ref=${txRef}`,
          customer: {
            email: profile.email,
            name: profile.name || "PersonaCam Creator",
          },
          customizations: {
            title: "PersonaCam Live Studio",
            description: `${pkg.name} — ${pkg.minutesGranted} live GPU minutes`,
          },
          meta: {
            userId: profile.id,
            packageCode: pkg.code,
          },
        }),
      });

      const flwJson = await flwRes.json();
      if (!flwRes.ok || flwJson.status !== "success" || !flwJson?.data?.link) {
        return NextResponse.json(
          { error: flwJson?.message || "Flutterwave checkout failed" },
          { status: 502 }
        );
      }

      return NextResponse.json({
        mode: "LIVE",
        checkoutUrl: flwJson.data.link,
        txRef,
      });
    }

    // Local sandbox fallback when FLUTTERWAVE_SECRET_KEY is not configured yet
    return NextResponse.json({
      mode: "SANDBOX_DEMO",
      txRef,
      amount,
      currency: parsed.data.currency,
      minutesGranted: pkg.minutesGranted,
      note: "FLUTTERWAVE_SECRET_KEY is not set yet. Use the sandbox confirmation button to test crediting Neon PostgreSQL.",
    });
  } catch (err) {
    console.error("Flutterwave checkout error:", err);
    return NextResponse.json(
      { error: "Unable to create Flutterwave checkout" },
      { status: 500 }
    );
  }
}
