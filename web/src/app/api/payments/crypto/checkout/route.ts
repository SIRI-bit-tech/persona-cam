import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getOrCreateUserProfile } from "@/lib/neon-auth";
import { getPackageByCode } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

const CryptoCheckoutSchema = z.object({
  packageCode: z.string().min(1),
  payCurrency: z
    .enum(["usdttrc20", "usdterc20", "btc", "eth", "sol"])
    .default("usdttrc20"),
});

export async function POST(req: NextRequest) {
  try {
    const profile = await getOrCreateUserProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "Please sign in first to pay with Crypto." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = CryptoCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid crypto checkout request" }, { status: 400 });
    }

    const pkg = getPackageByCode(parsed.data.packageCode);
    if (!pkg) {
      return NextResponse.json({ error: "Unknown plan or minute pack" }, { status: 404 });
    }

    const orderId = `cry_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    await prisma.paymentTransaction.create({
      data: {
        userId: profile.id,
        provider: "CRYPTO",
        externalRef: orderId,
        packageCode: pkg.code,
        amount: pkg.priceUsd,
        currency: parsed.data.payCurrency.toUpperCase(),
        minutesGranted: pkg.minutesGranted,
        status: "PENDING",
      },
    });

    const apiKey = process.env.NOWPAYMENTS_API_KEY;
    const isSandbox = process.env.NOWPAYMENTS_SANDBOX === "true";
    const apiBase = isSandbox
      ? "https://api-sandbox.nowpayments.io/v1"
      : "https://api.nowpayments.io/v1";

    if (apiKey) {
      const invoiceRes = await fetch(`${apiBase}/invoice`, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          price_amount: pkg.priceUsd,
          price_currency: "usd",
          pay_currency: parsed.data.payCurrency,
          order_id: orderId,
          order_description: `${pkg.name} — ${pkg.minutesGranted} PersonaCam GPU minutes`,
          ipn_callback_url: `${appUrl}/api/payments/crypto/webhook`,
          success_url: `${appUrl}/billing?provider=crypto&ref=${orderId}`,
          cancel_url: `${appUrl}/billing?canceled=1`,
        }),
      });

      const invoiceJson = await invoiceRes.json();
      if (!invoiceRes.ok || !invoiceJson?.invoice_url) {
        return NextResponse.json(
          { error: invoiceJson?.message || "NOWPayments invoice creation failed" },
          { status: 502 }
        );
      }

      return NextResponse.json({
        mode: "LIVE",
        checkoutUrl: invoiceJson.invoice_url,
        orderId,
      });
    }

    // Local sandbox fallback when NOWPAYMENTS_API_KEY is not configured yet
    return NextResponse.json({
      mode: "SANDBOX_DEMO",
      txRef: orderId,
      amount: pkg.priceUsd,
      currency: parsed.data.payCurrency.toUpperCase(),
      minutesGranted: pkg.minutesGranted,
      note: "NOWPAYMENTS_API_KEY is not set yet. Use the sandbox confirmation button to test crediting Neon PostgreSQL.",
    });
  } catch (err) {
    console.error("Crypto checkout error:", err);
    return NextResponse.json(
      { error: "Unable to create crypto invoice" },
      { status: 500 }
    );
  }
}
