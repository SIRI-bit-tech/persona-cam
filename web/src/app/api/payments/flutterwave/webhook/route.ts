import { NextRequest, NextResponse } from "next/server";
import {
  confirmTransactionAndCreditMinutes,
  verifyFlutterwaveHash,
} from "@/lib/payments";

export async function POST(req: NextRequest) {
  try {
    const verifHash = req.headers.get("verif-hash");
    if (!verifyFlutterwaveHash(verifHash)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const payload = await req.json();
    const event = payload?.event;
    const data = payload?.data;

    if (event !== "charge.completed" || data?.status !== "successful") {
      return NextResponse.json({ received: true, ignored: true });
    }

    const txRef = String(data.tx_ref || "");
    const providerTxId = String(data.id || "");
    if (!txRef) {
      return NextResponse.json({ error: "Missing tx_ref" }, { status: 400 });
    }

    // Double-check transaction directly with Flutterwave API when secret key is present
    const flwSecret = process.env.FLUTTERWAVE_SECRET_KEY;
    if (flwSecret && providerTxId) {
      const verifyRes = await fetch(
        `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(providerTxId)}/verify`,
        {
          headers: { Authorization: `Bearer ${flwSecret}` },
        }
      );
      const verifyJson = await verifyRes.json();
      if (
        !verifyRes.ok ||
        verifyJson?.status !== "success" ||
        verifyJson?.data?.status !== "successful" ||
        verifyJson?.data?.tx_ref !== txRef
      ) {
        return NextResponse.json(
          { error: "Flutterwave transaction verification failed" },
          { status: 400 }
        );
      }
    }

    const result = await confirmTransactionAndCreditMinutes({
      externalRef: txRef,
      providerTxId,
    });

    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    console.error("Flutterwave webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
