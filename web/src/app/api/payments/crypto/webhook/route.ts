import { NextRequest, NextResponse } from "next/server";
import {
  confirmTransactionAndCreditMinutes,
  verifyNowPaymentsSignature,
} from "@/lib/payments";

export async function POST(req: NextRequest) {
  try {
    const signature = req.headers.get("x-nowpayments-sig");
    const payload = (await req.json()) as Record<string, unknown>;

    if (!verifyNowPaymentsSignature(payload, signature)) {
      return NextResponse.json({ error: "Invalid IPN signature" }, { status: 401 });
    }

    const paymentStatus = String(payload.payment_status || "").toLowerCase();
    const orderId = String(payload.order_id || "");
    const paymentId = String(payload.payment_id || "");

    if (!orderId) {
      return NextResponse.json({ error: "Missing order_id" }, { status: 400 });
    }

    if (paymentStatus !== "finished" && paymentStatus !== "confirmed") {
      return NextResponse.json({
        received: true,
        ignored: true,
        paymentStatus,
      });
    }

    const result = await confirmTransactionAndCreditMinutes({
      externalRef: orderId,
      providerTxId: paymentId,
    });

    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error("Crypto IPN webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
