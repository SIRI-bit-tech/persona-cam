import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import crypto from "crypto";
import { z } from "zod";
import { getOrCreateUserProfile } from "@/lib/neon-auth";
import { getReferenceById } from "@/lib/presets";
import { prisma } from "@/lib/prisma";

const TokenRequestSchema = z.object({
  mode: z.enum(["FACE_SWAP", "STYLE", "TRY_ON"]),
  presetId: z.string().min(1),
  cameraLabel: z.string().optional(),
  isDroidCam: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = TokenRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid session parameters" },
        { status: 400 }
      );
    }

    const profile = await getOrCreateUserProfile();
    const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
    const livekitKey = process.env.LIVEKIT_API_KEY;
    const livekitSecret = process.env.LIVEKIT_API_SECRET;

    if (profile && profile.minuteBalance <= 0) {
      return NextResponse.json(
        {
          error: "Out of GPU minutes. Top up with Flutterwave or Crypto to continue.",
          code: "INSUFFICIENT_BALANCE",
        },
        { status: 402 }
      );
    }

    const roomName = `studio-${crypto.randomBytes(6).toString("hex")}`;
    const presetMeta = getReferenceById(parsed.data.presetId);
    const presetKey = presetMeta?.workerPresetKey ?? parsed.data.presetId;

    let sessionId: string | null = null;
    if (profile) {
      const session = await prisma.streamSession.create({
        data: {
          userId: profile.id,
          roomName,
          mode: parsed.data.mode,
          presetId: parsed.data.presetId,
          cameraLabel: parsed.data.cameraLabel ?? null,
          isDroidCam: parsed.data.isDroidCam ?? false,
          status: "ACTIVE",
        },
      });
      sessionId = session.id;
    }

    // If LiveKit credentials are configured, issue studio + OBS stage + GPU worker tokens
    if (livekitUrl && livekitKey && livekitSecret) {
      const baseIdentity = profile
        ? `user-${profile.id}`
        : `guest-${crypto.randomBytes(4).toString("hex")}`;

      // 1. Studio participant token (publishes webcam, subscribes to swapped track)
      const studioAt = new AccessToken(livekitKey, livekitSecret, {
        identity: baseIdentity,
        metadata: JSON.stringify({
          mode: parsed.data.mode,
          presetId: parsed.data.presetId,
        }),
        ttl: "2h",
      });
      studioAt.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      });

      // 2. Clean OBS /stage viewer token (subscribe-only so OBS gets pure swapped feed)
      const stageAt = new AccessToken(livekitKey, livekitSecret, {
        identity: `obs-stage-${crypto.randomBytes(4).toString("hex")}`,
        ttl: "2h",
      });
      stageAt.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: false,
        canSubscribe: true,
        canPublishData: false,
      });

      // 3. Cloud GPU worker token (subscribes to webcam, publishes swapped video track)
      const workerAt = new AccessToken(livekitKey, livekitSecret, {
        identity: "gpu-worker",
        ttl: "2h",
      });
      workerAt.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      });

      const [token, stageToken, workerToken] = await Promise.all([
        studioAt.toJwt(),
        stageAt.toJwt(),
        workerAt.toJwt(),
      ]);

      // Auto-dispatch Modal GPU worker if MODAL_DISPATCH_URL is configured
      let workerDispatched = false;
      const modalDispatchUrl = process.env.MODAL_DISPATCH_URL;
      if (modalDispatchUrl) {
        try {
          const dispatchRes = await fetch(modalDispatchUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(process.env.WORKER_DISPATCH_SECRET
                ? { "x-worker-secret": process.env.WORKER_DISPATCH_SECRET }
                : {}),
            },
            body: JSON.stringify({
              livekit_url: livekitUrl,
              worker_token: workerToken,
              mode: parsed.data.mode,
              preset_id: parsed.data.presetId,
              preset_key: presetKey,
            }),
          });
          workerDispatched = dispatchRes.ok;
        } catch (dispatchErr) {
          console.error("Modal worker dispatch failed:", dispatchErr);
        }
      }

      return NextResponse.json({
        transport: "LIVEKIT_CLOUD",
        url: livekitUrl,
        token,
        stageToken,
        // Expose workerToken locally when Modal auto-dispatch isn't configured so Colab/local worker can join
        ...(modalDispatchUrl ? {} : { workerToken }),
        roomName,
        sessionId,
        workerDispatched,
        minuteBalance: profile?.minuteBalance ?? 5,
      });
    }

    // Local preview mode when LiveKit/GPU worker env vars aren't configured yet
    return NextResponse.json({
      transport: "LOCAL_PREVIEW",
      roomName,
      sessionId,
      workerDispatched: false,
      minuteBalance: profile?.minuteBalance ?? 5,
      note: "Add LIVEKIT_API_KEY, LIVEKIT_API_SECRET, NEXT_PUBLIC_LIVEKIT_URL, and MODAL_DISPATCH_URL to connect your cloud GPU worker.",
    });
  } catch (err) {
    console.error("LiveKit token error:", err);
    return NextResponse.json(
      { error: "Failed to initialize live session" },
      { status: 500 }
    );
  }
}
