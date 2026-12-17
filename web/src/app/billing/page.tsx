"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bitcoin,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PRICING_PACKAGES, type PricingPackage } from "@/lib/pricing";

interface TransactionRow {
  id: string;
  provider: "FLUTTERWAVE" | "CRYPTO";
  externalRef: string;
  packageCode: string;
  amount: number;
  currency: string;
  minutesGranted: number;
  status: string;
  createdAt: string;
}

interface SandboxCheckout {
  provider: "FLUTTERWAVE" | "CRYPTO";
  txRef: string;
  amount: number;
  currency: string;
  minutesGranted: number;
  note: string;
}

function BillingContent() {
  const searchParams = useSearchParams();
  const highlightedPlan = searchParams.get("plan");

  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [minuteBalance, setMinuteBalance] = useState<number>(0);
  const [currentPlan, setCurrentPlan] = useState<string>("FREE");
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [flwCurrency, setFlwCurrency] = useState<"USD" | "NGN">("USD");
  const [cryptoCurrency, setCryptoCurrency] = useState<
    "usdttrc20" | "usdterc20" | "btc" | "eth" | "sol"
  >("usdttrc20");

  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [sandboxModal, setSandboxModal] = useState<SandboxCheckout | null>(null);

  const loadAccount = useCallback(async () => {
    try {
      const res = await fetch("/api/me");
      if (!res.ok) return;
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      if (data.profile) {
        setMinuteBalance(data.profile.minuteBalance);
        setCurrentPlan(data.profile.plan);
      }
      if (Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  async function handleFlutterwavePay(pkg: PricingPackage) {
    setError(null);
    setSuccessMsg(null);
    setLoadingCode(`flw-${pkg.code}`);
    try {
      const res = await fetch("/api/payments/flutterwave/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageCode: pkg.code, currency: flwCurrency }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Flutterwave checkout failed.");
        return;
      }
      if (data.mode === "LIVE" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setSandboxModal({
        provider: "FLUTTERWAVE",
        txRef: data.txRef,
        amount: data.amount,
        currency: data.currency,
        minutesGranted: data.minutesGranted,
        note: data.note,
      });
    } catch {
      setError("Network error while starting Flutterwave checkout.");
    } finally {
      setLoadingCode(null);
    }
  }

  async function handleCryptoPay(pkg: PricingPackage) {
    setError(null);
    setSuccessMsg(null);
    setLoadingCode(`cry-${pkg.code}`);
    try {
      const res = await fetch("/api/payments/crypto/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageCode: pkg.code, payCurrency: cryptoCurrency }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Crypto checkout failed.");
        return;
      }
      if (data.mode === "LIVE" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setSandboxModal({
        provider: "CRYPTO",
        txRef: data.txRef,
        amount: data.amount,
        currency: data.currency,
        minutesGranted: data.minutesGranted,
        note: data.note,
      });
    } catch {
      setError("Network error while creating Crypto invoice.");
    } finally {
      setLoadingCode(null);
    }
  }

  async function confirmSandboxPayment() {
    if (!sandboxModal) return;
    setLoadingCode("confirm-sandbox");
    try {
      const res = await fetch("/api/payments/demo-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txRef: sandboxModal.txRef }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sandbox confirmation failed.");
      } else {
        setSuccessMsg(
          `Confirmed! +${sandboxModal.minutesGranted} live GPU minutes credited to your Neon account.`
        );
        setSandboxModal(null);
        await loadAccount();
      }
    } finally {
      setLoadingCode(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Account Balance Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#111114] p-6 md:flex-row md:items-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
              SaaS Billing &amp; Cloud GPU Minutes
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-white">
              Pay with Flutterwave or Crypto
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Minutes are only deducted while your cloud GPU swap is live. Idle feeds stop
              automatically after 60 seconds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {authenticated ? (
              <div className="flex items-center gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
                <div>
                  <div className="font-mono text-[10px] uppercase text-emerald-300">
                    Current Plan: {currentPlan}
                  </div>
                  <div className="text-xl font-bold text-white">
                    {minuteBalance}{" "}
                    <span className="text-xs font-normal text-zinc-300">GPU minutes</span>
                  </div>
                </div>
                <Link
                  href="/studio"
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950"
                >
                  Open Studio
                </Link>
              </div>
            ) : (
              <Link
                href="/auth"
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-zinc-950"
              >
                Sign In to Top Up Minutes
              </Link>
            )}
          </div>
        </div>

        {/* Currency & Crypto Method Controls */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#111114] px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-orange-400" />
            <span className="text-zinc-300">Flutterwave Currency:</span>
            <div className="inline-flex rounded-lg border border-white/10 bg-black/50 p-0.5">
              {(["USD", "NGN"] as const).map((cur) => (
                <button
                  key={cur}
                  onClick={() => setFlwCurrency(cur)}
                  className={`rounded-md px-2.5 py-1 font-mono ${
                    flwCurrency === cur
                      ? "bg-white text-zinc-950 font-semibold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Bitcoin className="h-4 w-4 text-emerald-400" />
            <span className="text-zinc-300">Crypto Asset (NOWPayments):</span>
            <select
              value={cryptoCurrency}
              onChange={(e) =>
                setCryptoCurrency(
                  e.target.value as "usdttrc20" | "usdterc20" | "btc" | "eth" | "sol"
                )
              }
              className="rounded-lg border border-white/10 bg-black/50 px-2.5 py-1 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="usdttrc20">USDT (TRC-20)</option>
              <option value="usdterc20">USDT (ERC-20)</option>
              <option value="btc">Bitcoin (BTC)</option>
              <option value="eth">Ethereum (ETH)</option>
              <option value="sol">Solana (SOL)</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {successMsg}
          </div>
        )}

        {/* Plans & Minute Packs */}
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PRICING_PACKAGES.map((pkg) => {
            const isHighlighted = highlightedPlan === pkg.code || pkg.badge === "Most Popular";
            return (
              <div
                key={pkg.code}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  isHighlighted
                    ? "border-emerald-500/50 bg-emerald-950/15"
                    : "border-white/10 bg-[#111114]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      {pkg.type === "SUBSCRIPTION" ? "Monthly Plan" : "One-Time Top-Up"}
                    </span>
                    {pkg.badge && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {pkg.badge}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-white">{pkg.name}</h2>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-white">
                      {flwCurrency === "NGN"
                        ? `₦${pkg.priceNgn.toLocaleString()}`
                        : `$${pkg.priceUsd}`}
                    </span>
                    <span className="font-mono text-xs text-emerald-400">
                      +{pkg.minutesGranted} min
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">{pkg.description}</p>

                  <ul className="mt-4 space-y-2 text-xs text-zinc-300">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 space-y-2">
                  <button
                    disabled={loadingCode !== null}
                    onClick={() => handleFlutterwavePay(pkg)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-500 py-2.5 text-xs font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.01] disabled:opacity-50"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {loadingCode === `flw-${pkg.code}`
                      ? "Opening Flutterwave..."
                      : `Pay with Flutterwave (${flwCurrency})`}
                  </button>
                  <button
                    disabled={loadingCode !== null}
                    onClick={() => handleCryptoPay(pkg)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    <Bitcoin className="h-3.5 w-3.5" />
                    {loadingCode === `cry-${pkg.code}`
                      ? "Creating Invoice..."
                      : `Pay with Crypto ($${pkg.priceUsd})`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Transaction History */}
        {authenticated && (
          <div className="mt-10 rounded-2xl border border-white/10 bg-[#111114] p-6">
            <h3 className="text-sm font-semibold text-white">Recent Payments</h3>
            {transactions.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500">
                No transactions yet. Choose a plan or minute pack above to top up.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 font-mono text-[10px] uppercase text-zinc-500">
                    <tr>
                      <th className="py-2 pr-4">Ref</th>
                      <th className="py-2 pr-4">Provider</th>
                      <th className="py-2 pr-4">Amount</th>
                      <th className="py-2 pr-4">Minutes</th>
                      <th className="py-2 pr-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-zinc-300">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-4 font-mono text-[11px]">{tx.externalRef}</td>
                        <td className="py-2.5 pr-4">{tx.provider}</td>
                        <td className="py-2.5 pr-4 font-mono">
                          {tx.amount} {tx.currency}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-emerald-400">
                          +{tx.minutesGranted} min
                        </td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                              tx.status === "CONFIRMED"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center gap-2 text-xs text-zinc-500">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>
            Flutterwave webhooks verify both <code className="text-zinc-300">verif-hash</code>{" "}
            and transaction status. Crypto IPNs verify HMAC-SHA512 signatures before crediting
            minutes.
          </span>
        </div>
      </main>

      {/* Sandbox Checkout Modal (when live keys aren't configured yet) */}
      {sandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111114] p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-emerald-400">
              <Sparkles className="h-4 w-4" />
              <span className="font-mono text-xs uppercase">
                {sandboxModal.provider} Sandbox Mode
              </span>
            </div>
            <h3 className="mt-2 text-base font-semibold text-white">
              Simulate Payment Confirmation
            </h3>
            <p className="mt-1 text-xs text-zinc-400">{sandboxModal.note}</p>

            <div className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs text-zinc-300">
              <div>Ref: {sandboxModal.txRef}</div>
              <div>
                Amount: {sandboxModal.amount} {sandboxModal.currency}
              </div>
              <div className="text-emerald-400">
                Credit: +{sandboxModal.minutesGranted} GPU minutes
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setSandboxModal(null)}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300"
              >
                Cancel
              </button>
              <button
                disabled={loadingCode === "confirm-sandbox"}
                onClick={confirmSandboxPayment}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950"
              >
                <Clock className="h-3.5 w-3.5" />
                {loadingCode === "confirm-sandbox"
                  ? "Crediting..."
                  : "Simulate Paid Webhook"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09090b]" />}>
      <BillingContent />
    </Suspense>
  );
}
