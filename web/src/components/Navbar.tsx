"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, CreditCard, LogOut, Radio, User } from "lucide-react";

interface AccountSummary {
  authenticated: boolean;
  profile: {
    email: string;
    name: string | null;
    plan: string;
    minuteBalance: number;
  } | null;
}

export function Navbar() {
  const [account, setAccount] = useState<AccountSummary | null>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setAccount(data);
      })
      .catch(() => {});
  }, []);

  async function handleSignOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    setAccount({ authenticated: false, profile: null });
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090b]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/40">
            <Radio className="h-4 w-4 text-emerald-400" />
          </span>
          <span className="text-base font-semibold tracking-tight text-white">
            PersonaCam
          </span>
          <span className="hidden rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400 sm:inline">
            Live Studio
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-zinc-400 md:flex">
          <Link href="/#how-it-works" className="hover:text-white">
            How It Works
          </Link>
          <Link href="/#capabilities" className="hover:text-white">
            Capabilities
          </Link>
          <Link href="/#use-cases" className="hover:text-white">
            Use Cases
          </Link>
          <Link href="/#pricing" className="hover:text-white">
            Pricing
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {account?.authenticated && account.profile ? (
            <>
              <Link
                href="/billing"
                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-xs text-emerald-300 hover:bg-emerald-500/20"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>{account.profile.minuteBalance} min</span>
              </Link>
              <Link
                href="/studio"
                className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02]"
              >
                <Camera className="h-3.5 w-3.5" />
                Open Studio
              </Link>
              <button
                onClick={handleSignOut}
                title="Sign out"
                className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth"
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-white/25"
              >
                <User className="h-3.5 w-3.5" />
                Sign In
              </Link>
              <Link
                href="/studio"
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02]"
              >
                <Camera className="h-3.5 w-3.5" />
                Launch Studio
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
