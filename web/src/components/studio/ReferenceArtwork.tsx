"use client";

import type { ReferenceItem } from "@/lib/presets";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const SKIN_TONES = ["#f2d0b6", "#e4b28f", "#c6865c", "#8d5533", "#613922", "#f6dcc6"];

export function ReferenceArtwork({
  item,
  circular = false,
}: {
  item: ReferenceItem;
  circular?: boolean;
}) {
  const seed = hashSeed(item.id);
  const shapeClass = circular ? "h-full w-full rounded-full" : "mb-2 h-16 w-full rounded-lg";

  if (item.kind === "FACE_SWAP") {
    const hasGlasses = seed % 4 === 0;
    const hairVariant = seed % 4;
    const skinTone = SKIN_TONES[seed % SKIN_TONES.length];
    const initials = getInitials(item.name);

    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden ${shapeClass}`}
        style={{
          background: `radial-gradient(circle at 35% 25%, ${item.accent}66, ${item.secondaryAccent}28 60%, #141418 100%)`,
        }}
      >
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          <circle cx="40" cy="30" r="24" fill={item.accent} fillOpacity="0.16" />
          {/* Shoulders / outfit */}
          <path
            d="M10 80 C13 60, 26 53, 40 53 C54 53, 67 60, 70 80 Z"
            fill="#1f1f26"
            stroke={item.accent}
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          {/* Neck */}
          <rect x="34" y="45" width="12" height="11" rx="5" fill={skinTone} fillOpacity="0.9" />
          {/* Head */}
          <ellipse cx="40" cy="32" rx="14" ry="16.5" fill={skinTone} />
          {/* Eyes */}
          <circle cx="34.5" cy="31" r="1.5" fill="#18181b" />
          <circle cx="45.5" cy="31" r="1.5" fill="#18181b" />
          {/* Subtle smile */}
          <path
            d="M35.5 39 Q40 42.5 44.5 39"
            fill="none"
            stroke="#3f271a"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          {/* Hair silhouette */}
          {hairVariant === 0 && (
            <path
              d="M25 32 C25 14, 55 14, 55 32 C51 21, 29 21, 25 32 Z"
              fill="#18181b"
            />
          )}
          {hairVariant === 1 && (
            <path
              d="M24 38 C23 13, 57 13, 56 38 C53 20, 27 20, 24 38 Z"
              fill={item.secondaryAccent}
            />
          )}
          {hairVariant === 2 && (
            <path
              d="M26 28 C27 14, 53 14, 54 28 C47 21, 33 21, 26 28 Z"
              fill="#d4d4d8"
            />
          )}
          {hairVariant === 3 && (
            <path
              d="M25 34 C25 15, 55 15, 55 34 C50 22, 30 22, 25 34 Z"
              fill="#3f271a"
            />
          )}
          {/* Optional glasses */}
          {hasGlasses && (
            <g stroke="#18181b" strokeWidth="1.3" fill="rgba(255,255,255,0.18)">
              <rect x="29" y="28" width="9" height="6" rx="2" />
              <rect x="42" y="28" width="9" height="6" rx="2" />
              <line x1="38" y1="31" x2="42" y2="31" />
            </g>
          )}
        </svg>
        {!circular && (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
            {initials}
          </span>
        )}
      </div>
    );
  }

  if (item.kind === "STYLE") {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden ${shapeClass}`}
        style={{
          background: `linear-gradient(135deg, ${item.accent}60, ${item.secondaryAccent}40 60%, #09090b)`,
        }}
      >
        {item.id === "style-pixel" && (
          <div
            className="absolute inset-0 opacity-50"
            style={{
              backgroundImage: `linear-gradient(to right, ${item.accent}66 1px, transparent 1px), linear-gradient(to bottom, ${item.accent}66 1px, transparent 1px)`,
              backgroundSize: "7px 7px",
            }}
          />
        )}
        {item.id === "style-ink" && (
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "repeating-linear-gradient(-45deg, #fff 0px, #fff 1px, transparent 1px, transparent 5px)",
            }}
          />
        )}
        {item.id === "style-neon" && (
          <div
            className="absolute inset-0 opacity-60"
            style={{
              background:
                "radial-gradient(circle at 25% 45%, #a855f7aa, transparent 55%), radial-gradient(circle at 75% 55%, #06b6d4aa, transparent 55%)",
            }}
          />
        )}
        <span className="relative rounded-full bg-black/65 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-white backdrop-blur">
          {item.name}
        </span>
      </div>
    );
  }

  // TRY_ON (10 Outfit References)
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${shapeClass}`}
      style={{
        background: `linear-gradient(145deg, ${item.accent}45, ${item.secondaryAccent}25 65%, #121216)`,
      }}
    >
      <svg viewBox="0 0 80 80" className="h-full w-full p-2" aria-hidden="true">
        <path
          d="M22 18 L32 13 L40 20 L48 13 L58 18 L68 33 L59 40 L55 32 L55 66 L25 66 L25 32 L21 40 L12 33 Z"
          fill="#18181b"
          stroke={item.accent}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line
          x1="40"
          y1="20"
          x2="40"
          y2="66"
          stroke={item.accent}
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
