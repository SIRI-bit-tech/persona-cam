import crypto from "crypto";
import { prisma } from "./prisma";
import { getPackageByCode } from "./pricing";

/**
 * Idempotently marks a PaymentTransaction as CONFIRMED and credits GPU minutes
 * to the user's balance inside a single Postgres transaction.
 */
export async function confirmTransactionAndCreditMinutes(params: {
  externalRef: string;
  providerTxId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.paymentTransaction.findUnique({
      where: { externalRef: params.externalRef },
    });

    if (!existing) {
      throw new Error(`Transaction not found for ref: ${params.externalRef}`);
    }

    if (existing.status === "CONFIRMED") {
      return { alreadyProcessed: true, transaction: existing };
    }

    const updated = await tx.paymentTransaction.update({
      where: { id: existing.id },
      data: {
        status: "CONFIRMED",
        providerTxId: params.providerTxId ?? existing.providerTxId,
      },
    });

    const pkg = getPackageByCode(existing.packageCode);

    await tx.userProfile.update({
      where: { id: existing.userId },
      data: {
        minuteBalance: { increment: existing.minutesGranted },
        ...(pkg?.planTier ? { plan: pkg.planTier } : {}),
      },
    });

    await tx.minuteLedger.create({
      data: {
        userId: existing.userId,
        deltaMinutes: existing.minutesGranted,
        reason: "PURCHASE",
        referenceId: existing.externalRef,
      },
    });

    if (pkg?.type === "SUBSCRIPTION" && pkg.planTier) {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + 30);

      await tx.subscription.create({
        data: {
          userId: existing.userId,
          plan: pkg.planTier,
          status: "active",
          provider: existing.provider,
          externalId: params.providerTxId ?? existing.externalRef,
          currentPeriodEnd: periodEnd,
        },
      });
    }

    return { alreadyProcessed: false, transaction: updated };
  });
}

/**
 * Verifies NOWPayments IPN HMAC-SHA512 signature over sorted JSON keys.
 */
export function verifyNowPaymentsSignature(
  payload: Record<string, unknown>,
  signatureHeader: string | null
): boolean {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!secret || !signatureHeader) return false;

  const sortedKeys = Object.keys(payload).sort();
  const sortedObj: Record<string, unknown> = {};
  for (const k of sortedKeys) {
    sortedObj[k] = payload[k];
  }

  const hmac = crypto.createHmac("sha512", secret);
  hmac.update(JSON.stringify(sortedObj));
  const digest = hmac.digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(digest, "utf8"),
      Buffer.from(signatureHeader, "utf8")
    );
  } catch {
    return false;
  }
}

/**
 * Verifies Flutterwave webhook verif-hash header.
 */
export function verifyFlutterwaveHash(headerValue: string | null): boolean {
  const secret = process.env.FLUTTERWAVE_WEBHOOK_SECRET;
  if (!secret || !headerValue) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(secret, "utf8"),
      Buffer.from(headerValue, "utf8")
    );
  } catch {
    return false;
  }
}
