import type { PlanTier } from "@prisma/client";

export interface PricingPackage {
  code: string;
  name: string;
  type: "SUBSCRIPTION" | "TOPUP";
  planTier?: PlanTier;
  minutesGranted: number;
  priceUsd: number;
  priceNgn: number;
  badge?: string;
  description: string;
  features: string[];
}

export const PRICING_PACKAGES: PricingPackage[] = [
  {
    code: "creator_monthly",
    name: "Creator",
    type: "SUBSCRIPTION",
    planTier: "CREATOR",
    minutesGranted: 120,
    priceUsd: 19,
    priceNgn: 29500,
    badge: "Most Popular",
    description: "For Twitch streamers, sketch creators, and faceless YouTube hosts.",
    features: [
      "120 live cloud GPU minutes / month",
      "All 46 original references (30 faces, 6 styles, 10 outfits)",
      "Custom face uploads with instant content check",
      "Clean 16:9 OBS window + DroidCam & webcam support",
      "Zero server recording — local device recording only",
    ],
  },
  {
    code: "pro_monthly",
    name: "Pro Studio",
    type: "SUBSCRIPTION",
    planTier: "PRO",
    minutesGranted: 500,
    priceUsd: 59,
    priceNgn: 92000,
    badge: "Best Value",
    description: "For daily streamers, VTuber studios, classrooms, and security teams.",
    features: [
      "500 live cloud GPU minutes / month",
      "Priority warm GPU pool (faster start & reconnect)",
      "1080p clean OBS output + Chroma Key background",
      "All 46 references + unlimited moderated custom uploads",
      "Priority email & Discord support",
    ],
  },
  {
    code: "pack_60",
    name: "60-Minute Pack",
    type: "TOPUP",
    minutesGranted: 60,
    priceUsd: 12,
    priceNgn: 18500,
    description: "One-time top-up. Minutes never expire. Great for Crypto & workshops.",
    features: [
      "60 live cloud GPU minutes",
      "Pay once with Flutterwave or Crypto (USDT/BTC/ETH/SOL)",
      "Full access to all 46 references & OBS clean window",
    ],
  },
  {
    code: "pack_300",
    name: "300-Minute Pack",
    type: "TOPUP",
    minutesGranted: 300,
    priceUsd: 45,
    priceNgn: 70000,
    description: "Bulk one-time top-up for long streams, classes, or awareness drills.",
    features: [
      "300 live cloud GPU minutes",
      "Pay once with Flutterwave or Crypto (USDT/BTC/ETH/SOL)",
      "Full access to all 46 references & OBS clean window",
    ],
  },
];

export function getPackageByCode(code: string): PricingPackage | undefined {
  return PRICING_PACKAGES.find((p) => p.code === code);
}
