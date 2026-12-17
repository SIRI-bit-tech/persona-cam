# PersonaCam — Live AI Face Swap Webcam SaaS

Browser-based real-time AI face swap, 6 full-frame styles, and 10 outfit try-ons — **no local GPU or install required**. Built for **OBS Studio**, **DroidCam** (laptop, desktop, and phone), **Neon PostgreSQL**, **Neon Managed Better Auth**, **Flutterwave**, and **Crypto (NOWPayments)**.

## Project Structure
- `web/` — Next.js 15 App Router SaaS (Landing page, Live Studio, Clean `/stage` OBS Window, Neon Auth, Flutterwave + Crypto billing, GPU minute metering)
- `gpu-worker/` — Python LiveKit WebRTC GPU worker (`InsightFace` + `StreamDiffusion` + `Modal` deployment)

## Quick Start (Web SaaS)
```powershell
cd web
npm install
npx prisma db push
npm run dev
```
Open `http://localhost:3000`:
- `/` — SaaS marketing website
- `/auth` — Neon Managed Better Auth sign-in / sign-up (5 free trial GPU minutes)
- `/studio` — Live Webcam Studio (Built-in, USB, DroidCam input switcher, 46 references, custom moderated face uploads, local-only recording)
- `/stage` — Chromeless 16:9 OBS Output Window (for OBS Window Capture or Browser Source)
- `/billing` — Flutterwave (USD / NGN) & Crypto (USDT, BTC, ETH, SOL) checkout & history

## Environment Variables (`web/.env`)
See `web/.env.example` for all keys:
- **Neon PostgreSQL & Neon Auth:** `DATABASE_URL`, `DATABASE_URL_POOLED`, `NEON_AUTH_BASE_URL`
- **LiveKit WebRTC:** `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_LIVEKIT_URL`
- **Flutterwave:** `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_PUBLIC_KEY`, `FLUTTERWAVE_WEBHOOK_SECRET`
- **Crypto (NOWPayments):** `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, `NOWPAYMENTS_SANDBOX`
- **Content Moderation:** `OPENAI_API_KEY` (optional for custom uploaded faces)
