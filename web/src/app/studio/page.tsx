"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  Check,
  CircleDot,
  Copy,
  Download,
  ExternalLink,
  FlipHorizontal2,
  HelpCircle,
  Radio,
  RefreshCw,
  Shield,
  Smartphone,
  Square,
  Star,
  Upload,
  X,
} from "lucide-react";
import { Room, RoomEvent, Track } from "livekit-client";
import { Navbar } from "@/components/Navbar";
import { ReferenceArtwork } from "@/components/studio/ReferenceArtwork";
import {
  FACE_REFERENCES,
  OUTFIT_REFERENCES,
  STYLE_REFERENCES,
  type ReferenceItem,
  type ReferenceKind,
} from "@/lib/presets";

type StudioStatus =
  | "READY"
  | "CONNECTING"
  | "LIVE_CLOUD"
  | "LIVE_PREVIEW"
  | "RECONNECTING"
  | "ERROR";

interface CustomFace {
  id: string;
  name: string;
  previewUrl: string;
  imageBase64?: string;
}

const DEFAULT_QUICK_PICKS = FACE_REFERENCES.slice(0, 6).map((f) => f.id);

function classifyCamera(label: string): { badge: string; isDroidCam: boolean } {
  const lower = label.toLowerCase();
  if (lower.includes("droidcam")) return { badge: "DroidCam", isDroidCam: true };
  if (lower.includes("obs")) return { badge: "OBS Virtual", isDroidCam: false };
  if (lower.includes("usb") || lower.includes("logitech") || lower.includes("elgato")) {
    return { badge: "USB Cam", isDroidCam: false };
  }
  return { badge: "Built-in / System", isDroidCam: false };
}

async function compressFaceToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      URL.revokeObjectURL(url);
      resolve(dataUrl.split(",")[1] || "");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to decode image"));
    };
    img.src = url;
  });
}

export default function StudioPage() {
  // Left pane: FREE local camera preview (you)
  const localInputVideoRef = useRef<HTMLVideoElement | null>(null);
  // Right pane: LIVE AI swapped output (once you click Start Face Swap / Restyle / Try On)
  const outputPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteCloudVideoRef = useRef<HTMLVideoElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const lastFrameTimeRef = useRef<number>(Date.now());
  const reconnectAttemptedRef = useRef<boolean>(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"720p" | "1080p">("720p");
  const [mirrored, setMirrored] = useState<boolean>(true);
  const [chromaKey, setChromaKey] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<ReferenceKind>("FACE_SWAP");
  const [selectedRef, setSelectedRef] = useState<ReferenceItem>(FACE_REFERENCES[0]);
  const [quickPickIds, setQuickPickIds] = useState<string[]>(DEFAULT_QUICK_PICKS);
  const [customFaces, setCustomFaces] = useState<CustomFace[]>([]);
  const [activeCustomFace, setActiveCustomFace] = useState<CustomFace | null>(null);

  const [status, setStatus] = useState<StudioStatus>("READY");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [minuteBalance, setMinuteBalance] = useState<number>(5);
  const [stageLivekitUrl, setStageLivekitUrl] = useState<string>("");
  const [stageToken, setStageToken] = useState<string>("");
  const [workerToken, setWorkerToken] = useState<string>("");
  const [copiedColab, setCopiedColab] = useState<boolean>(false);
  const [cloudTrackReady, setCloudTrackReady] = useState<boolean>(false);
  const [copiedObsUrl, setCopiedObsUrl] = useState<boolean>(false);

  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showGallery, setShowGallery] = useState<boolean>(false);
  const [galleryTab, setGalleryTab] = useState<"presets" | "mine">("presets");
  const [showGuide, setShowGuide] = useState<boolean>(false);

  const isLive = status === "LIVE_CLOUD" || status === "LIVE_PREVIEW";

  const broadcastStageState = useCallback(
    (override?: Partial<{ presetName: string; filter: string; mirrored: boolean; chromaKey: boolean; deviceId: string; resolution: "720p" | "1080p"; livekitUrl: string; stageToken: string }>) => {
      if (!channelRef.current) return;
      channelRef.current.postMessage({
        type: "STAGE_SYNC",
        presetName: override?.presetName ?? (activeCustomFace ? activeCustomFace.name : selectedRef.name),
        mode: activeCustomFace ? "FACE_SWAP" : selectedRef.kind,
        filter: override?.filter ?? (activeCustomFace ? "contrast(1.06)" : selectedRef.previewFilter ?? "none"),
        mirrored: override?.mirrored ?? mirrored,
        chromaKey: override?.chromaKey ?? chromaKey,
        deviceId: override?.deviceId ?? selectedDeviceId,
        resolution: override?.resolution ?? resolution,
        livekitUrl: override?.livekitUrl ?? stageLivekitUrl,
        stageToken: override?.stageToken ?? stageToken,
      });
    },
    [activeCustomFace, chromaKey, mirrored, resolution, selectedDeviceId, selectedRef, stageLivekitUrl, stageToken]
  );

  useEffect(() => {
    channelRef.current = new BroadcastChannel("personacam-stage");
    channelRef.current.onmessage = (ev) => {
      if (ev.data?.type === "STAGE_REQUEST_SYNC") broadcastStageState();
    };
    return () => channelRef.current?.close();
  }, [broadcastStageState]);

  useEffect(() => {
    broadcastStageState();
  }, [broadcastStageState]);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) setMinuteBalance(data.profile.minuteBalance);
      })
      .catch(() => {});
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter((d) => d.kind === "videoinput");
      setDevices(cams);
      if (cams.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(cams[0].deviceId);
      }
    } catch {
      // Wait for camera permission
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.("devicechange", refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.("devicechange", refreshDevices);
    };
  }, [refreshDevices]);

  const stopLiveSwap = useCallback(async (action: "end" | "timeout" = "end") => {
    if (roomRef.current) {
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    if (remoteCloudVideoRef.current) {
      remoteCloudVideoRef.current.srcObject = null;
    }
    if (outputPreviewVideoRef.current) {
      outputPreviewVideoRef.current.srcObject = null;
    }
    setStageLivekitUrl("");
    setStageToken("");
    setWorkerToken("");
    setCloudTrackReady(false);
    setStatus("READY");

    if (sessionId) {
      try {
        await fetch("/api/sessions/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, action }),
        });
      } catch {
        // best-effort
      }
      setSessionId(null);
    }
  }, [sessionId]);

  const closeCamera = useCallback(() => {
    stopLiveSwap("end");
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (localInputVideoRef.current) {
      localInputVideoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, [stopLiveSwap]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      roomRef.current?.disconnect();
    };
  }, []);

  // Step 1: Open FREE local camera preview (left box) without spending GPU minutes
  const openLocalCamera = useCallback(
    async (overrideDeviceId?: string): Promise<MediaStream | null> => {
      setErrorDetail(null);
      const targetDeviceId = overrideDeviceId ?? selectedDeviceId;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            deviceId: targetDeviceId ? { exact: targetDeviceId } : undefined,
            width: { ideal: resolution === "1080p" ? 1920 : 1280 },
            height: { ideal: resolution === "1080p" ? 1080 : 720 },
            frameRate: { ideal: 30 },
          },
        });

        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;

        if (localInputVideoRef.current) {
          localInputVideoRef.current.srcObject = stream;
          await localInputVideoRef.current.play().catch(() => {});
        }
        if (isLive && status === "LIVE_PREVIEW" && outputPreviewVideoRef.current) {
          outputPreviewVideoRef.current.srcObject = stream;
          await outputPreviewVideoRef.current.play().catch(() => {});
        }

        setCameraOpen(true);
        await refreshDevices();
        return stream;
      } catch (err: unknown) {
        const name = err instanceof DOMException ? err.name : "";
        setStatus("ERROR");
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErrorDetail(
            "Access denied — allow camera permissions in your browser address bar and try again."
          );
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setErrorDetail(
            "Camera busy — close other apps or disable the DroidCam/webcam source inside OBS so the browser can use it."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setErrorDetail(
            "No camera detected — plug in a USB webcam, enable your laptop camera, or start the DroidCam client."
          );
        } else {
          setErrorDetail("Unable to open camera. Check your webcam or DroidCam client.");
        }
        return null;
      }
    },
    [isLive, refreshDevices, resolution, selectedDeviceId, status]
  );

  // 60-second no-picture watchdog + 60-second GPU minute heartbeat
  useEffect(() => {
    if (!isLive) return;

    lastFrameTimeRef.current = Date.now();
    let frameCallbackId: number | null = null;
    const videoEl = localInputVideoRef.current;

    const tickFrame = () => {
      lastFrameTimeRef.current = Date.now();
      if (videoEl && "requestVideoFrameCallback" in videoEl) {
        frameCallbackId = (
          videoEl as HTMLVideoElement & {
            requestVideoFrameCallback: (cb: () => void) => number;
          }
        ).requestVideoFrameCallback(tickFrame);
      }
    };
    if (videoEl && "requestVideoFrameCallback" in videoEl) tickFrame();

    const watchdog = setInterval(() => {
      if ((Date.now() - lastFrameTimeRef.current) / 1000 >= 60) {
        setErrorDetail(
          "No picture for 60 seconds — check your webcam or DroidCam connection and restart."
        );
        stopLiveSwap("timeout");
        setStatus("ERROR");
      }
    }, 5000);

    const billing = setInterval(async () => {
      if (!sessionId) return;
      try {
        const res = await fetch("/api/sessions/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, action: "tick" }),
        });
        const data = await res.json();
        if (typeof data.minuteBalance === "number") setMinuteBalance(data.minuteBalance);
        if (res.status === 402) {
          setErrorDetail(
            "Out of live GPU minutes. Top up with Flutterwave or Crypto to continue."
          );
          stopLiveSwap("end");
          setStatus("ERROR");
        }
      } catch {
        // transient
      }
    }, 60000);

    return () => {
      clearInterval(watchdog);
      clearInterval(billing);
      if (frameCallbackId !== null && videoEl && "cancelVideoFrameCallback" in videoEl) {
        (
          videoEl as HTMLVideoElement & {
            cancelVideoFrameCallback: (id: number) => void;
          }
        ).cancelVideoFrameCallback(frameCallbackId);
      }
    };
  }, [isLive, sessionId, stopLiveSwap]);

  const notifyWorkerPreset = useCallback(
    async (item: ReferenceItem | CustomFace, mode: ReferenceKind) => {
      if (!roomRef.current) return;
      const isCustom = "imageBase64" in item && Boolean(item.imageBase64);
      const payload = new TextEncoder().encode(
        isCustom
          ? JSON.stringify({
              type: "SET_CUSTOM_FACE",
              customId: item.id,
              imageBase64: (item as CustomFace).imageBase64,
            })
          : JSON.stringify({
              type: "SET_PRESET",
              mode,
              presetId: item.id,
              workerPresetKey: "workerPresetKey" in item ? item.workerPresetKey : item.id,
            })
      );
      try {
        await roomRef.current.localParticipant.publishData(payload, { reliable: true });
      } catch {
        // ignore
      }
    },
    []
  );

  // Step 2: Start Live AI Output (right box)
  const startLiveSwap = useCallback(async () => {
    setErrorDetail(null);
    let stream = streamRef.current;
    if (!stream) {
      stream = await openLocalCamera();
      if (!stream) return;
    }

    setStatus("CONNECTING");
    reconnectAttemptedRef.current = false;

    const activeTrack = stream.getVideoTracks()[0];
    const cameraLabel = activeTrack?.label || "Default Camera";
    const { isDroidCam } = classifyCamera(cameraLabel);

    try {
      const tokenRes = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: activeCustomFace ? "FACE_SWAP" : selectedRef.kind,
          presetId: activeCustomFace ? activeCustomFace.id : selectedRef.id,
          cameraLabel,
          isDroidCam,
        }),
      });
      const tokenData = await tokenRes.json();

      if (tokenRes.status === 402) {
        setStatus("ERROR");
        setErrorDetail(tokenData.error);
        return;
      }

      if (tokenData.sessionId) setSessionId(tokenData.sessionId);
      if (typeof tokenData.minuteBalance === "number") {
        setMinuteBalance(tokenData.minuteBalance);
      }

      if (tokenData.transport === "LIVEKIT_CLOUD" && tokenData.url && tokenData.token) {
        setStageLivekitUrl(tokenData.url);
        setStageToken(tokenData.stageToken || "");
        setWorkerToken(tokenData.workerToken || "");

        const connectLiveKit = async () => {
          const room = new Room({ adaptiveStream: true, dynacast: true });
          roomRef.current = room;

          room.on(RoomEvent.ParticipantConnected, (participant) => {
            if (participant.identity === "gpu-worker") {
              // Immediately send active custom face or preset once Colab/Modal GPU worker joins
              setTimeout(() => {
                if (activeCustomFace) {
                  notifyWorkerPreset(activeCustomFace, "FACE_SWAP");
                } else {
                  notifyWorkerPreset(selectedRef, selectedRef.kind);
                }
              }, 600);
            }
          });

          room.on(RoomEvent.TrackSubscribed, (track) => {
            if (track.kind === Track.Kind.Video && remoteCloudVideoRef.current) {
              track.attach(remoteCloudVideoRef.current);
              setCloudTrackReady(true);
            }
          });

          room.on(RoomEvent.Disconnected, () => {
            if (!reconnectAttemptedRef.current) {
              reconnectAttemptedRef.current = true;
              setStatus("RECONNECTING");
              setTimeout(() => {
                connectLiveKit().catch(() => {
                  setStatus("ERROR");
                  setErrorDetail(
                    "Dropped link after 1 automatic reconnect attempt. Click Start to reconnect."
                  );
                });
              }, 1500);
            } else {
              setStatus("ERROR");
              setErrorDetail("Connection dropped. Click Start to reconnect.");
            }
          });

          await room.connect(tokenData.url, tokenData.token);
          if (activeTrack) await room.localParticipant.publishTrack(activeTrack);
          setStatus("LIVE_CLOUD");
        };

        await connectLiveKit();
      } else {
        // Local studio preview of the live output panel
        setStatus("LIVE_PREVIEW");
        if (outputPreviewVideoRef.current) {
          outputPreviewVideoRef.current.srcObject = stream;
          await outputPreviewVideoRef.current.play().catch(() => {});
        }
      }
    } catch {
      setStatus("LIVE_PREVIEW");
      if (outputPreviewVideoRef.current) {
        outputPreviewVideoRef.current.srcObject = stream;
        await outputPreviewVideoRef.current.play().catch(() => {});
      }
    }
  }, [activeCustomFace, openLocalCamera, selectedRef]);

  // Keep output preview video attached when entering LIVE_PREVIEW
  useEffect(() => {
    if (status === "LIVE_PREVIEW" && streamRef.current && outputPreviewVideoRef.current) {
      outputPreviewVideoRef.current.srcObject = streamRef.current;
      outputPreviewVideoRef.current.play().catch(() => {});
    }
  }, [status]);

  function startLocalRecording() {
    if (!streamRef.current) return;
    recordedChunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(streamRef.current, { mimeType });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `personacam-${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
    };
    recorder.start();
    recorderRef.current = recorder;
    setIsRecording(true);
  }

  function stopLocalRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setIsRecording(false);
  }

  async function handleCustomFaceUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload-face", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Content check failed.");
        return;
      }
      const previewUrl = URL.createObjectURL(file);
      const imageBase64 = await compressFaceToBase64(file).catch(() => "");
      const custom: CustomFace = {
        id: data.ephemeralId,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 18),
        previewUrl,
        imageBase64,
      };
      setCustomFaces((prev) => [custom, ...prev]);
      setActiveCustomFace(custom);
      setActiveTab("FACE_SWAP");
      notifyWorkerPreset(custom, "FACE_SWAP");
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function toggleQuickPick(id: string) {
    setQuickPickIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 6) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }

  function buildStageUrl(): string {
    const params = new URLSearchParams({
      deviceId: selectedDeviceId,
      resolution,
      preset: activeCustomFace ? activeCustomFace.name : selectedRef.name,
      mode: activeCustomFace ? "FACE_SWAP" : selectedRef.kind,
      mirrored: mirrored ? "1" : "0",
      chromaKey: chromaKey ? "1" : "0",
    });
    if (stageLivekitUrl && stageToken) {
      params.set("lkUrl", stageLivekitUrl);
      params.set("lkToken", stageToken);
    }
    return `/stage?${params.toString()}`;
  }

  function openCleanObsWindow() {
    window.open(
      buildStageUrl(),
      "PersonaCamOBSStage",
      "width=1280,height=720,menubar=no,toolbar=no,location=no,status=no"
    );
  }

  async function copyObsBrowserSourceUrl() {
    const fullUrl = `${window.location.origin}${buildStageUrl()}`;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopiedObsUrl(true);
    setTimeout(() => setCopiedObsUrl(false), 2000);
  }

  async function copyColabSnippet() {
    const snippet = `LIVEKIT_URL = "${stageLivekitUrl}"\nWORKER_TOKEN = "${workerToken}"`;
    await navigator.clipboard.writeText(snippet).catch(() => {});
    setCopiedColab(true);
    setTimeout(() => setCopiedColab(false), 2500);
  }

  // Current tab's full list + 6 quick picks shown in the compact left grid
  const currentTabList =
    activeTab === "FACE_SWAP"
      ? FACE_REFERENCES
      : activeTab === "STYLE"
      ? STYLE_REFERENCES
      : OUTFIT_REFERENCES;

  const quickPickItems =
    activeTab === "FACE_SWAP"
      ? FACE_REFERENCES.filter((f) => quickPickIds.includes(f.id)).slice(0, 6)
      : currentTabList.slice(0, 6);

  const activeDeviceInfo = devices.find((d) => d.deviceId === selectedDeviceId);
  const activeCamMeta = classifyCamera(activeDeviceInfo?.label || "");

  const startButtonLabel =
    activeTab === "FACE_SWAP"
      ? "Start Face Swap"
      : activeTab === "STYLE"
      ? "Start Restyle"
      : "Start Try On";

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8">
        {/* Studio Sub-Header (matches clean Live Studio layout) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold tracking-tight text-white">Live studio</h1>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#141418] px-3.5 py-1 text-xs text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>Live Cloud GPU · 1 min/min</span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5 text-emerald-400" />
              DroidCam &amp; OBS
            </button>
            <span
              className={`font-mono text-xs ${
                isLive
                  ? "text-emerald-400"
                  : status === "ERROR"
                  ? "text-red-400"
                  : "text-zinc-400"
              }`}
            >
              {status === "LIVE_CLOUD"
                ? "Live (Cloud GPU)"
                : status === "LIVE_PREVIEW"
                ? "Live (Preview)"
                : status === "CONNECTING"
                ? "Connecting..."
                : status === "RECONNECTING"
                ? "Reconnecting (1/1)..."
                : status === "ERROR"
                ? "Error"
                : "Ready"}
            </span>
          </div>
        </div>

        {/* Clear Error Banner */}
        {errorDetail && (
          <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorDetail}</span>
            </div>
            <button onClick={() => setErrorDetail(null)} className="text-red-300 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* DUAL-PANE STUDIO: Left = Camera Input (You) + Controls | Right = Live AI Output (Swapped) */}
        <div className="grid items-start gap-5 lg:grid-cols-12">
          {/* LEFT COLUMN (~380px / 4 cols) */}
          <div className="space-y-4 lg:col-span-4">
            {/* 1. CAMERA INPUT (FREE LOCAL PREVIEW — SHOWS YOU LIVE) */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121216]">
              <div className="relative aspect-[16/10] w-full bg-[#0e0e11]">
                <video
                  ref={localInputVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraOpen ? "block" : "hidden"}`}
                  style={{ transform: mirrored ? "scaleX(-1)" : "none" }}
                />

                <span className="pointer-events-none absolute left-3 top-2.5 rounded bg-black/55 px-2 py-0.5 text-[11px] font-medium text-zinc-300 backdrop-blur">
                  Camera input
                </span>

                {cameraOpen && activeCamMeta.isDroidCam && (
                  <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300 ring-1 ring-emerald-500/40 backdrop-blur">
                    <Smartphone className="h-3 w-3" />
                    DroidCam
                  </span>
                )}

                {!cameraOpen ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                    <button
                      onClick={() => openLocalCamera()}
                      className="rounded-full border border-white/15 bg-[#1b1b21] px-5 py-2 text-xs font-medium text-white shadow-md transition-transform duration-150 hover:scale-[1.02] hover:border-white/30"
                    >
                      Open camera (free)
                    </button>
                    <p className="mt-2.5 text-[11px] text-zinc-500">
                      Free local preview · Never saved
                    </p>
                  </div>
                ) : (
                  <button
                    onClick={closeCamera}
                    className="absolute bottom-2.5 right-2.5 rounded-full bg-black/70 px-2.5 py-1 text-[10px] text-zinc-300 backdrop-blur hover:text-white"
                  >
                    Close camera
                  </button>
                )}
              </div>

              {/* Compact Camera Switcher (Laptop / USB / DroidCam) */}
              <div className="flex items-center gap-2 border-t border-white/10 bg-[#0f0f13] px-3 py-2">
                <Camera className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <select
                  value={selectedDeviceId}
                  onChange={(e) => {
                    setSelectedDeviceId(e.target.value);
                    if (cameraOpen) openLocalCamera(e.target.value);
                  }}
                  className="min-w-0 flex-1 bg-transparent text-[11px] text-zinc-300 focus:outline-none"
                >
                  {devices.length === 0 ? (
                    <option value="" className="bg-zinc-900">
                      Laptop / USB / DroidCam (Auto)
                    </option>
                  ) : (
                    devices.map((d, idx) => {
                      const meta = classifyCamera(d.label || `Camera ${idx + 1}`);
                      return (
                        <option key={d.deviceId || idx} value={d.deviceId} className="bg-zinc-900">
                          [{meta.badge}] {d.label || `Webcam ${idx + 1}`}
                        </option>
                      );
                    })
                  )}
                </select>
                <button
                  onClick={refreshDevices}
                  title="Refresh cameras"
                  className="text-zinc-500 hover:text-emerald-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 2. EFFECT SWITCHER (Face swap / Restyle / Try on) */}
            <div>
              <p className="mb-2 text-xs font-medium text-zinc-400">Effect</p>
              <div className="grid grid-cols-3 rounded-full border border-white/10 bg-[#121216] p-1 text-xs font-medium">
                {(
                  [
                    ["FACE_SWAP", "Face swap"],
                    ["STYLE", "Restyle"],
                    ["TRY_ON", "Try on"],
                  ] as const
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    onClick={() => {
                      setActiveTab(kind);
                      setActiveCustomFace(null);
                      const first =
                        kind === "FACE_SWAP"
                          ? FACE_REFERENCES[0]
                          : kind === "STYLE"
                          ? STYLE_REFERENCES[0]
                          : OUTFIT_REFERENCES[0];
                      setSelectedRef(first);
                      notifyWorkerPreset(first, kind);
                    }}
                    className={`rounded-full py-2 transition-transform duration-150 ${
                      activeTab === kind
                        ? "bg-white font-semibold text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. REFERENCE IMAGE (Upload + 6 Circular Quick Picks + More(30) Gallery Button) */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">Reference image</span>
                <button
                  onClick={() => setShowGallery(true)}
                  className="text-[11px] text-zinc-400 hover:text-white"
                >
                  Browse all ({currentTabList.length}) →
                </button>
              </div>

              {uploadError && (
                <div className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-300">
                  {uploadError}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2.5">
                {/* Tile 1: Upload Custom Face */}
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#15151a] text-[11px] font-medium text-zinc-300 hover:border-white/25 hover:text-white">
                  <Upload className="mb-1 h-4 w-4 text-zinc-400" />
                  <span>{uploading ? "..." : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleCustomFaceUpload}
                    className="hidden"
                  />
                </label>

                {/* Active custom face if uploaded, else 6 circular Quick Picks */}
                {activeTab === "FACE_SWAP" && customFaces.length > 0 && (
                  <button
                    onClick={() => {
                      const cf = customFaces[0];
                      setActiveCustomFace(cf);
                      notifyWorkerPreset(cf, "FACE_SWAP");
                    }}
                    title={customFaces[0].name}
                    className={`relative aspect-square rounded-full p-0.5 transition-transform duration-150 hover:scale-[1.03] ${
                      activeCustomFace?.id === customFaces[0].id
                        ? "ring-2 ring-white"
                        : "ring-1 ring-white/15"
                    }`}
                  >
                    <img
                      src={customFaces[0].previewUrl}
                      alt={customFaces[0].name}
                      className="h-full w-full rounded-full object-cover"
                    />
                    {activeCustomFace?.id === customFaces[0].id && (
                      <span className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950 shadow">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                )}

                {quickPickItems
                  .slice(0, activeTab === "FACE_SWAP" && customFaces.length > 0 ? 5 : 6)
                  .map((item) => {
                    const isSelected = !activeCustomFace && selectedRef.id === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveCustomFace(null);
                          setSelectedRef(item);
                          notifyWorkerPreset(item, item.kind);
                        }}
                        title={`${item.name} — ${item.description}`}
                        className={`relative aspect-square rounded-full p-0.5 transition-transform duration-150 hover:scale-[1.03] ${
                          isSelected ? "ring-2 ring-white" : "ring-1 ring-white/10"
                        }`}
                      >
                        <ReferenceArtwork item={item} circular />
                        {isSelected && (
                          <span className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950 shadow">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}

                {/* Tile 8: More (30) / More (6) / More (10) -> opens Reference Gallery Modal */}
                <button
                  onClick={() => {
                    setGalleryTab("presets");
                    setShowGallery(true);
                  }}
                  className="flex aspect-square items-center justify-center rounded-full border border-white/10 bg-[#15151a] text-[11px] font-medium text-zinc-300 hover:border-white/25 hover:text-white"
                >
                  More ({currentTabList.length})
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (8 cols): LARGE LIVE AI OUTPUT PANEL */}
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121216]">
              <div
                className="relative aspect-video w-full overflow-hidden bg-[#0e0e11]"
                style={{ backgroundColor: chromaKey && isLive ? "#00b140" : "#0e0e11" }}
              >
                {/* Swapped Live Preview video (local preview mode) */}
                <video
                  ref={outputPreviewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    status === "LIVE_PREVIEW" ? "block" : "hidden"
                  }`}
                  style={{
                    transform: mirrored ? "scaleX(-1)" : "none",
                    filter: activeCustomFace
                      ? "contrast(1.06) saturate(1.06)"
                      : selectedRef.previewFilter || "none",
                  }}
                />

                {/* Swapped Cloud GPU video (LiveKit cloud mode) */}
                <video
                  ref={remoteCloudVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    status === "LIVE_CLOUD" && cloudTrackReady ? "block" : "hidden"
                  }`}
                  style={{ transform: mirrored ? "scaleX(-1)" : "none" }}
                />

                {status === "LIVE_CLOUD" && !cloudTrackReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0e0e11]/95 p-6 text-center">
                    <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
                    <p className="mt-4 text-sm font-medium text-white">
                      Connected to LiveKit Cloud — waiting for GPU Worker...
                    </p>
                    <p className="mt-1.5 max-w-md text-xs text-zinc-400">
                      Your webcam is live in LiveKit. Run{" "}
                      <code className="text-emerald-300">PersonaCam_Colab_Free_GPU.ipynb</code>{" "}
                      on Google Colab (free T4 GPU) and paste your session token into Cell 3:
                    </p>
                    {workerToken && (
                      <button
                        onClick={copyColabSnippet}
                        className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02]"
                      >
                        {copiedColab ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied! Paste into Colab Cell 3
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Colab Join Token
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                <span className="pointer-events-none absolute left-4 top-3 rounded bg-black/55 px-2.5 py-1 text-xs font-medium text-zinc-300 backdrop-blur">
                  Live AI output
                </span>

                {/* Active target reference chip in top-right when live */}
                {isLive && (
                  <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-2 rounded-full border border-white/15 bg-black/70 py-1 pl-1.5 pr-3 backdrop-blur">
                    <div className="h-6 w-6 shrink-0 overflow-hidden rounded-full">
                      {activeCustomFace ? (
                        <img
                          src={activeCustomFace.previewUrl}
                          alt={activeCustomFace.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ReferenceArtwork item={selectedRef} circular />
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-emerald-300">
                      {activeCustomFace ? activeCustomFace.name : selectedRef.name}
                    </span>
                  </div>
                )}

                {/* Centered Start Face Swap CTA (before going live) */}
                {!isLive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                    {/* Selected reference mini preview above Start button */}
                    <div className="mb-4 flex items-center gap-2.5 rounded-full border border-white/10 bg-[#18181e] py-1.5 pl-2 pr-3.5">
                      <div className="h-7 w-7 overflow-hidden rounded-full">
                        {activeCustomFace ? (
                          <img
                            src={activeCustomFace.previewUrl}
                            alt={activeCustomFace.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ReferenceArtwork item={selectedRef} circular />
                        )}
                      </div>
                      <span className="text-xs text-zinc-200">
                        Selected:{" "}
                        <strong className="font-medium text-white">
                          {activeCustomFace ? activeCustomFace.name : selectedRef.name}
                        </strong>
                      </span>
                    </div>

                    <button
                      disabled={status === "CONNECTING"}
                      onClick={startLiveSwap}
                      className="rounded-full bg-[#fb7185] px-7 py-3 text-sm font-semibold text-zinc-950 shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#fda4af] disabled:opacity-60"
                    >
                      {status === "CONNECTING" ? "Starting live studio..." : startButtonLabel}
                    </button>

                    <p className="mt-3 text-xs text-zinc-400">
                      {minuteBalance} live GPU minutes available{" "}
                      <Link href="/billing" className="text-emerald-400 hover:underline">
                        (Top up with Flutterwave / Crypto)
                      </Link>
                    </p>
                  </div>
                )}
              </div>

              {/* Bottom Studio Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0f0f13] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {isLive ? (
                    <button
                      onClick={() => {
                        if (isRecording) stopLocalRecording();
                        stopLiveSwap("end");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-4 py-1.5 text-xs font-semibold text-red-200 ring-1 ring-red-500/40 hover:bg-red-500/30"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Stop Swap
                    </button>
                  ) : (
                    <button
                      onClick={startLiveSwap}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#fb7185] px-4 py-1.5 text-xs font-semibold text-zinc-950"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      {startButtonLabel}
                    </button>
                  )}

                  <button
                    disabled={!cameraOpen && !isLive}
                    onClick={isRecording ? stopLocalRecording : startLocalRecording}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs disabled:opacity-40 ${
                      isRecording
                        ? "border-red-500/50 bg-red-500/20 text-red-200"
                        : "border-white/10 bg-white/5 text-zinc-200 hover:border-white/25"
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Download className="h-3.5 w-3.5" />
                        Save Clip
                      </>
                    ) : (
                      <>
                        <CircleDot className="h-3.5 w-3.5 text-red-400" />
                        Record
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => setMirrored((m) => !m)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs ${
                      mirrored
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-white/10 text-zinc-400"
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" />
                    Mirror
                  </button>

                  <button
                    onClick={() => setChromaKey((c) => !c)}
                    className={`rounded-full border px-2.5 py-1.5 text-xs ${
                      chromaKey
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-white/10 text-zinc-400"
                    }`}
                  >
                    Green Screen
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as "720p" | "1080p")}
                    className="rounded-full border border-white/10 bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 focus:outline-none"
                  >
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                  </select>

                  <button
                    onClick={copyObsBrowserSourceUrl}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-200 hover:border-white/25"
                  >
                    {copiedObsUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                        OBS URL
                      </>
                    )}
                  </button>

                  <button
                    onClick={openCleanObsWindow}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-transform duration-150 hover:scale-[1.02]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Clean OBS Window
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-zinc-500">
              Free camera preview · 5 free min on sign-up · Three effects · Record &amp; OBS ·
              DroidCam &amp; webcam ready
            </p>
          </div>
        </div>

        {/* Privacy Notice Footer */}
        <div className="mt-8 flex items-center gap-2 border-t border-white/10 pt-4 text-[11px] text-zinc-500">
          <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            Camera preview is free. We do not store your camera feed. Recordings stay on your
            device. Live cloud swaps run in volatile GPU memory and disconnect automatically
            after 60s of inactivity.
          </span>
        </div>
      </main>

      {/* REFERENCE GALLERY MODAL (matches screenshot #2 with circular portraits + Star Quick Picks) */}
      {showGallery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#121216] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Reference Gallery</h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Use a clear, front-facing photo of one person, with both eyes visible and even
                  lighting. Avoid groups and dark photos.
                </p>
              </div>
              <button
                onClick={() => setShowGallery(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-zinc-300 hover:border-white/35 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                onClick={() => setGalleryTab("presets")}
                className={`rounded-full border px-4 py-1.5 text-xs font-medium ${
                  galleryTab === "presets"
                    ? "border-white/30 bg-white/10 text-white"
                    : "border-white/10 text-zinc-400 hover:text-white"
                }`}
              >
                Presets ({currentTabList.length})
              </button>
              <button
                onClick={() => setGalleryTab("mine")}
                className={`rounded-full border px-4 py-1.5 text-xs font-medium ${
                  galleryTab === "mine"
                    ? "border-white/30 bg-white/10 text-white"
                    : "border-white/10 text-zinc-400 hover:text-white"
                }`}
              >
                My images ({customFaces.length})
              </button>
              {activeTab === "FACE_SWAP" && (
                <>
                  <button
                    onClick={() => setQuickPickIds(DEFAULT_QUICK_PICKS)}
                    className="rounded-full border border-white/10 px-4 py-1.5 text-xs text-zinc-300 hover:border-white/25"
                  >
                    Restore defaults
                  </button>
                  <span className="ml-auto font-mono text-xs text-zinc-400">
                    Quick picks ({quickPickIds.length}/6)
                  </span>
                </>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 overflow-y-auto pr-1 sm:grid-cols-4">
              {galleryTab === "mine" ? (
                customFaces.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-xs text-zinc-500">
                    No custom uploads yet. Click <strong>Upload</strong> in the studio to add
                    your own photo (checked for safety, never stored).
                  </div>
                ) : (
                  customFaces.map((cf) => {
                    const selected = activeCustomFace?.id === cf.id;
                    return (
                      <div key={cf.id} className="flex flex-col items-center gap-1.5">
                        <button
                          onClick={() => {
                            setActiveCustomFace(cf);
                            notifyWorkerPreset(cf, "FACE_SWAP");
                            setShowGallery(false);
                          }}
                          className={`relative aspect-square w-full max-w-[150px] rounded-full p-0.5 ${
                            selected ? "ring-2 ring-white" : "ring-1 ring-white/15"
                          }`}
                        >
                          <img
                            src={cf.previewUrl}
                            alt={cf.name}
                            className="h-full w-full rounded-full object-cover"
                          />
                          {selected && (
                            <span className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-zinc-950">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </button>
                        <span className="truncate text-xs text-zinc-300">{cf.name}</span>
                      </div>
                    );
                  })
                )
              ) : (
                currentTabList.map((item) => {
                  const selected = !activeCustomFace && selectedRef.id === item.id;
                  const pinned = quickPickIds.includes(item.id);
                  return (
                    <div key={item.id} className="flex flex-col items-center gap-1.5">
                      <div className="relative aspect-square w-full max-w-[150px]">
                        <button
                          onClick={() => {
                            setActiveCustomFace(null);
                            setSelectedRef(item);
                            notifyWorkerPreset(item, item.kind);
                            setShowGallery(false);
                          }}
                          className={`h-full w-full rounded-full p-0.5 transition-transform duration-150 hover:scale-[1.02] ${
                            selected ? "ring-2 ring-white" : "ring-1 ring-white/15"
                          }`}
                        >
                          <ReferenceArtwork item={item} circular />
                        </button>

                        {selected && (
                          <span className="pointer-events-none absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-zinc-950 shadow">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}

                        {activeTab === "FACE_SWAP" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleQuickPick(item.id);
                            }}
                            title={pinned ? "Pinned to Quick Picks" : "Pin to Quick Picks"}
                            className={`absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full shadow ${
                              pinned
                                ? "bg-white text-zinc-950"
                                : "border border-white/20 bg-black/70 text-zinc-400 hover:text-white"
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${pinned ? "fill-current" : ""}`} />
                          </button>
                        )}
                      </div>
                      <span className="truncate text-xs font-medium text-zinc-200">
                        {item.name}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* DroidCam + OBS Setup Modal */}
      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#121216] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                DroidCam + OBS Studio Setup (Laptop, Desktop &amp; Phone)
              </h3>
              <button onClick={() => setShowGuide(false)} className="text-zinc-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-300">
              <li className="rounded-xl border border-white/10 bg-black/40 p-3">
                <strong className="text-emerald-400">1. Open camera (free):</strong> Pick your
                laptop webcam, desktop USB camera, or <strong>DroidCam</strong> in the left{" "}
                <em>Camera input</em> box to preview yourself live for free.
              </li>
              <li className="rounded-xl border border-white/10 bg-black/40 p-3">
                <strong className="text-emerald-400">2. Avoid camera busy errors:</strong> Don&apos;t
                add DroidCam directly in OBS at the same time — let PersonaCam capture it first.
              </li>
              <li className="rounded-xl border border-white/10 bg-black/40 p-3">
                <strong className="text-emerald-400">3. Start Swap &amp; Open Clean OBS Window:</strong>{" "}
                Click <strong>Start Face Swap</strong>, then open <strong>Clean OBS Window</strong>{" "}
                (or paste <strong>OBS URL</strong> into an OBS Browser Source).
              </li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
