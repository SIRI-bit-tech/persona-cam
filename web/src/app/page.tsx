import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CreditCard,
  Layers,
  Monitor,
  Palette,
  Radio,
  Shield,
  Shirt,
  Smartphone,
  Sparkles,
  Tv,
  Users,
  Video,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PRICING_PACKAGES } from "@/lib/pricing";

const CAPABILITIES = [
  {
    num: "01",
    tag: "Status",
    title: "Clear Error Messages",
    desc: "Camera busy, access denied, no camera, or no picture for 60 seconds; a dropped link reconnects once automatically.",
    icon: AlertTriangle,
  },
  {
    num: "02",
    tag: "Input",
    title: "Switch Cameras",
    desc: "Pick a laptop built-in webcam, desktop USB webcam, or DroidCam virtual camera from the live list without restarting.",
    icon: Camera,
  },
  {
    num: "03",
    tag: "Faces",
    title: "46 Original References",
    desc: "The AI face swap webcam library has 30 original faces, plus your own custom uploads after an instant content check.",
    icon: Users,
  },
  {
    num: "04",
    tag: "Styles",
    title: "6 Styles, Not Stickers",
    desc: "Anime, pixel art, clay, watercolor, ink comic, neon cyber — redrawn over the whole frame, not pasted on like webcam filters.",
    icon: Palette,
  },
  {
    num: "05",
    tag: "Try-on",
    title: "10 Outfit References",
    desc: "Try-on mode dresses you in library clothing on camera so you can check a costume or stream look in real time.",
    icon: Shirt,
  },
  {
    num: "06",
    tag: "Privacy",
    title: "Feed Not Saved",
    desc: "The camera feed is processed in volatile cloud GPU memory and never stored; local recordings stay strictly on your own device.",
    icon: Shield,
  },
];

const USE_CASES = [
  {
    title: "Stream as a Character",
    subtitle: "Twitch streamer live with a swapped face",
    desc: "Keep a Twitch or YouTube stream on air as a character, redrawn in real time and captured cleanly in OBS.",
    examples: ["Just Chatting", "Gaming", "Q&A"],
    icon: Tv,
  },
  {
    title: "Record Sketch Characters",
    subtitle: "Sketch recorded with a swapped webcam face",
    desc: "Swap faces between takes to play several characters, record locally to your device, then cut Shorts and Reels.",
    examples: ["Skits", "Shorts", "Reels"],
    icon: Video,
  },
  {
    title: "Keep Your Face Private",
    subtitle: "Faceless channel host with a swapped face",
    desc: "Let a tutorial or commentary host talk naturally on camera without ever showing their real identity.",
    examples: ["Tutorials", "Commentary", "Reviews"],
    icon: Shield,
  },
  {
    title: "VTuber Look, No Rig",
    subtitle: "Persona preview for a VTuber-style stream",
    desc: "Live webcam face swap in style mode gives streamers an anime, pixel art, or clay look with zero 3D rigging.",
    examples: ["Anime streams", "Pixel art", "Debuts"],
    icon: Sparkles,
  },
  {
    title: "Teach Media Literacy",
    subtitle: "Classroom demo of a live face swap",
    desc: "Media-literacy teachers show students a real-time AI swap on a classroom laptop using a safe library face.",
    examples: ["Media literacy", "Ethics class", "Workshops"],
    icon: Layers,
  },
  {
    title: "Run a Security Drill",
    subtitle: "Security team running a deepfake awareness drill",
    desc: "Show staff how a faked colleague could look on a live meeting call using a controlled library reference.",
    examples: ["Awareness training", "Phishing drills", "Onboarding"],
    icon: Radio,
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <Navbar />

      {/* HERO */}
      <section className="studio-grid-bg relative border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                No GPU or Install · Works with OBS &amp; DroidCam
              </div>

              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Live Face Swap on Your Webcam,{" "}
                <span className="text-emerald-400">No GPU or Install.</span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                The live face swap plays in a clean browser window, so{" "}
                <strong className="font-medium text-zinc-200">OBS</strong> can pick it
                up for a stream, a recording, or a meeting. Use your{" "}
                <strong className="font-medium text-zinc-200">
                  laptop webcam, desktop USB camera, or DroidCam
                </strong>{" "}
                — nothing to render afterward, and your camera feed is never saved.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02]"
                >
                  Open Live Studio
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/billing"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-medium text-white hover:border-white/30"
                >
                  Pay with Flutterwave or Crypto
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <Monitor className="h-3.5 w-3.5 text-emerald-400" />
                  Laptop &amp; Desktop Webcams
                </span>
                <span className="flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                  DroidCam + OBS Ready
                </span>
                <span className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-emerald-400" />
                  Feed Never Saved
                </span>
              </div>
            </div>

            {/* Live Studio Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/10 bg-[#111114] p-4 shadow-2xl">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span className="font-mono text-zinc-300">OBS CLEAN STAGE · 16:9</span>
                  </div>
                  <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                    DroidCam / USB / Built-in
                  </span>
                </div>

                <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-zinc-950">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(16,185,129,0.22),transparent_60%),radial-gradient(circle_at_80%_75%,rgba(249,115,22,0.18),transparent_55%)]" />
                  <div className="relative flex h-full flex-col justify-between p-4">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-black/60 px-2 py-1 font-mono text-[11px] text-emerald-300 backdrop-blur">
                        MODE: FACE SWAP · ARIA VANCE
                      </span>
                      <span className="rounded-md bg-black/60 px-2 py-1 font-mono text-[11px] text-zinc-300 backdrop-blur">
                        CLOUD GPU · 30 FPS
                      </span>
                    </div>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-xs font-medium text-white">
                          Clean Browser Output Window
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          Capture directly in OBS Studio with zero UI borders
                        </p>
                      </div>
                      <Link
                        href="/studio"
                        className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950"
                      >
                        Try Live →
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
                  <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                    <div className="text-base font-semibold text-white">30</div>
                    <div className="text-zinc-400">Faces</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                    <div className="text-base font-semibold text-white">6</div>
                    <div className="text-zinc-400">Full Styles</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/40 p-2">
                    <div className="text-base font-semibold text-white">10</div>
                    <div className="text-zinc-400">Outfits</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS + DROIDCAM / OBS */}
      <section id="how-it-works" className="border-b border-white/10 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
              How It Works in Real Time
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Browser to Cloud GPU to OBS — zero rendering afterward.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
              An AI face swap webcam replaces the face in your live camera picture with the
              face from one reference image while you stay on camera. Your browser sends each
              frame to a cloud service, which redraws it and sends it back. A session needs no
              graphics card, and the camera feed is not saved. OBS then sends the swapped
              picture wherever you need it.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-4">
            {[
              {
                step: "01",
                title: "Pick Any Camera",
                body: "Select your laptop webcam, desktop USB camera, or DroidCam (phone/laptop/desktop client) right inside the browser.",
              },
              {
                step: "02",
                title: "Choose a Reference",
                body: "Pick from 46 built-in references (30 faces, 6 full-frame styles, 10 outfits) or upload a custom photo after a content check.",
              },
              {
                step: "03",
                title: "Cloud GPU Redraws Live",
                body: "Frames stream over low-latency WebRTC to a cloud GPU and return redrawn in real time — no local GPU required.",
              },
              {
                step: "04",
                title: "Capture in OBS Studio",
                body: "Pop out the chromeless 16:9 Clean Output Window for OBS Window Capture, Browser Source, or OBS Virtual Camera into meetings.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-white/10 bg-[#111114] p-5"
              >
                <span className="font-mono text-xs text-emerald-400">{item.step}</span>
                <h3 className="mt-2 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 CAPABILITIES */}
      <section id="capabilities" className="border-b border-white/10 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
                Modes, Cameras &amp; Privacy
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                What the AI Face Swap Webcam Can Do
              </h2>
            </div>
            <Link
              href="/studio"
              className="text-sm font-medium text-emerald-400 hover:text-emerald-300"
            >
              Explore all 46 references in Studio →
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.num}
                  className="rounded-2xl border border-white/10 bg-[#111114] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-zinc-500">
                      {cap.num} · {cap.tag.toUpperCase()}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-emerald-400">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-white">{cap.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6 USE CASES */}
      <section id="use-cases" className="border-b border-white/10 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
            Who Uses an AI Face Swap Webcam
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Six real setups, from streams to classrooms.
          </h2>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {USE_CASES.map((uc) => {
              const Icon = uc.icon;
              return (
                <div
                  key={uc.title}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111114] p-6"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <Icon className="h-4 w-4 text-emerald-400" />
                      <span>{uc.subtitle}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-white">{uc.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">{uc.desc}</p>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-1.5 border-t border-white/10 pt-4">
                    {uc.examples.map((ex) => (
                      <span
                        key={ex}
                        className="rounded-md border border-white/10 bg-black/40 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SAAS PRICING (FLUTTERWAVE + CRYPTO) */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
                Simple SaaS Pricing
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Start with 5 free minutes. Pay with Flutterwave or Crypto.
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <CreditCard className="h-4 w-4 text-emerald-400" />
              <span>Cards, Bank Transfer, Mobile Money (Flutterwave) · USDT, BTC, ETH, SOL</span>
            </div>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PRICING_PACKAGES.map((pkg) => (
              <div
                key={pkg.code}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  pkg.badge === "Most Popular"
                    ? "border-emerald-500/50 bg-emerald-950/15"
                    : "border-white/10 bg-[#111114]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      {pkg.type === "SUBSCRIPTION" ? "Monthly Plan" : "One-Time Pack"}
                    </span>
                    {pkg.badge && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {pkg.badge}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-xl font-semibold text-white">{pkg.name}</h3>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-white">${pkg.priceUsd}</span>
                    <span className="font-mono text-xs text-zinc-400">
                      / ₦{pkg.priceNgn.toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {pkg.description}
                  </p>

                  <ul className="mt-5 space-y-2.5 text-xs text-zinc-300">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/billing?plan=${pkg.code}`}
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-xs font-semibold transition-transform duration-150 hover:scale-[1.01] ${
                    pkg.badge === "Most Popular"
                      ? "bg-emerald-500 text-zinc-950"
                      : "border border-white/15 bg-white/5 text-white hover:border-white/30"
                  }`}
                >
                  Choose {pkg.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-10 text-center text-xs text-zinc-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} PersonaCam. Live AI Face Swap Webcam — Feed Not Saved.</p>
          <div className="flex items-center gap-5">
            <Link href="/studio" className="hover:text-zinc-300">
              Live Studio
            </Link>
            <Link href="/stage" className="hover:text-zinc-300">
              OBS Stage
            </Link>
            <Link href="/billing" className="hover:text-zinc-300">
              Billing
            </Link>
            <Link href="/auth" className="hover:text-zinc-300">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
