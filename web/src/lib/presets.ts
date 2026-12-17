export type ReferenceKind = "FACE_SWAP" | "STYLE" | "TRY_ON";

export interface ReferenceItem {
  id: string;
  name: string;
  kind: ReferenceKind;
  category: string;
  accent: string;
  secondaryAccent: string;
  description: string;
  /** CSS filter used for instant local preview before cloud GPU worker attaches */
  previewFilter?: string;
  /** Model / LoRA preset identifier sent to the Python GPU worker */
  workerPresetKey: string;
}

const FACE_SEEDS: Array<[string, string, string, string]> = [
  ["Aria Vance", "Streamer", "#f97316", "#ea580c"],
  ["Marcus Cole", "Host", "#0ea5e9", "#0284c7"],
  ["Sora Takahashi", "Creator", "#ec4899", "#db2777"],
  ["Devon Brooks", "Gaming", "#8b5cf6", "#7c3aed"],
  ["Elena Rostova", "Editorial", "#14b8a6", "#0d9488"],
  ["Kofi Mensah", "Podcast", "#f59e0b", "#d97706"],
  ["Lina Chen", "Tutorial", "#06b6d4", "#0891b2"],
  ["Mateo Silva", "Comedy", "#ef4444", "#dc2626"],
  ["Nadia Okafor", "Presenter", "#10b981", "#059669"],
  ["Julian Mercer", "Commentary", "#6366f1", "#4f46e5"],
  ["Chloe Bennett", "Lifestyle", "#f43f5e", "#e11d48"],
  ["Tariq Al-Mansoor", "Tech", "#3b82f6", "#2563eb"],
  ["Hannah Lindqvist", "Educator", "#22c55e", "#16a34a"],
  ["Kai Nakamura", "Esports", "#a855f7", "#9333ea"],
  ["Zara Patel", "Interviewer", "#eab308", "#ca8a04"],
  ["Owen Gallagher", "Sketch", "#f97316", "#c2410c"],
  ["Maya Morales", "Reviewer", "#ec4899", "#be185d"],
  ["Darius Grant", "Security", "#64748b", "#475569"],
  ["Freya Novak", "VTuber", "#06b6d4", "#0e7490"],
  ["Samir Haddad", "Workshop", "#14b8a6", "#0f766e"],
  ["Tessa Kim", "Just Chatting", "#f43f5e", "#be123c"],
  ["Lucas Moreau", "Cinema", "#8b5cf6", "#6d28d9"],
  ["Amara Diallo", "Keynote", "#f59e0b", "#b45309"],
  ["Caleb Foster", "Reaction", "#10b981", "#047857"],
  ["Yuki Sato", "Design", "#3b82f6", "#1d4ed8"],
  ["Rachel Goldstein", "Broadcast", "#6366f1", "#4338ca"],
  ["Victor Alvarez", "Character", "#ef4444", "#b91c1c"],
  ["Priya Nair", "Demo", "#0ea5e9", "#0369a1"],
  ["Noah Sterling", "Narrator", "#71717a", "#52525b"],
  ["Isla MacLeod", "Studio", "#d946ef", "#a21caf"],
];

export const FACE_REFERENCES: ReferenceItem[] = FACE_SEEDS.map(
  ([name, category, accent, secondaryAccent], idx) => ({
    id: `face-${String(idx + 1).padStart(2, "0")}`,
    name,
    kind: "FACE_SWAP",
    category,
    accent,
    secondaryAccent,
    description: `Original studio reference #${idx + 1} tuned for live webcam alignment.`,
    previewFilter: "contrast(1.06) saturate(1.08)",
    workerPresetKey: `faces/ref_${String(idx + 1).padStart(2, "0")}.png`,
  })
);

export const STYLE_REFERENCES: ReferenceItem[] = [
  {
    id: "style-anime",
    name: "Anime",
    kind: "STYLE",
    category: "Full-Frame",
    accent: "#ec4899",
    secondaryAccent: "#8b5cf6",
    description: "Cel-shaded anime redraw over the entire frame — VTuber look, no 3D rig.",
    previewFilter: "saturate(1.55) contrast(1.18) brightness(1.04)",
    workerPresetKey: "streamdiffusion/anime_v2",
  },
  {
    id: "style-pixel",
    name: "Pixel Art",
    kind: "STYLE",
    category: "Full-Frame",
    accent: "#10b981",
    secondaryAccent: "#059669",
    description: "Crisp 16-bit retro pixel art conversion across face, hands, and room.",
    previewFilter: "contrast(1.35) saturate(1.3)",
    workerPresetKey: "streamdiffusion/pixel_16bit",
  },
  {
    id: "style-clay",
    name: "Clay",
    kind: "STYLE",
    category: "Full-Frame",
    accent: "#f59e0b",
    secondaryAccent: "#d97706",
    description: "Tactile stop-motion claymation shading with soft studio rim light.",
    previewFilter: "sepia(0.18) saturate(1.25) contrast(1.12)",
    workerPresetKey: "streamdiffusion/claymation_3d",
  },
  {
    id: "style-watercolor",
    name: "Watercolor",
    kind: "STYLE",
    category: "Full-Frame",
    accent: "#06b6d4",
    secondaryAccent: "#0284c7",
    description: "Fluid hand-painted pigment washes with paper grain texture.",
    previewFilter: "brightness(1.08) contrast(0.92) saturate(1.25)",
    workerPresetKey: "streamdiffusion/watercolor_wash",
  },
  {
    id: "style-ink",
    name: "Ink Comic",
    kind: "STYLE",
    category: "Full-Frame",
    accent: "#e4e4e7",
    secondaryAccent: "#71717a",
    description: "Bold graphic-novel linework and halftone shadows redrawn live.",
    previewFilter: "grayscale(0.85) contrast(1.65) brightness(1.05)",
    workerPresetKey: "streamdiffusion/ink_comic",
  },
  {
    id: "style-neon",
    name: "Neon Cyber",
    kind: "STYLE",
    category: "Full-Frame",
    accent: "#a855f7",
    secondaryAccent: "#06b6d4",
    description: "High-contrast cybernetic lighting with electric magenta & cyan rim glow.",
    previewFilter: "hue-rotate(-25deg) saturate(1.85) contrast(1.28)",
    workerPresetKey: "streamdiffusion/neon_cyber",
  },
];

export const OUTFIT_REFERENCES: ReferenceItem[] = [
  {
    id: "outfit-01",
    name: "Cyberpunk Trench",
    kind: "TRY_ON",
    category: "Outerwear",
    accent: "#a855f7",
    secondaryAccent: "#6366f1",
    description: "High-collar matte techwear trench with subtle reflective seams.",
    previewFilter: "contrast(1.1) saturate(1.1)",
    workerPresetKey: "outfits/cyberpunk_trench.png",
  },
  {
    id: "outfit-02",
    name: "Studio Heavy Hoodie",
    kind: "TRY_ON",
    category: "Casual",
    accent: "#f97316",
    secondaryAccent: "#ea580c",
    description: "Boxy heavyweight creator hoodie in warm charcoal.",
    previewFilter: "contrast(1.05)",
    workerPresetKey: "outfits/studio_hoodie.png",
  },
  {
    id: "outfit-03",
    name: "Tailored Blazer",
    kind: "TRY_ON",
    category: "Broadcast",
    accent: "#0ea5e9",
    secondaryAccent: "#0369a1",
    description: "Clean single-breasted navy blazer for webinars and security drills.",
    previewFilter: "contrast(1.08) brightness(1.02)",
    workerPresetKey: "outfits/tailored_blazer.png",
  },
  {
    id: "outfit-04",
    name: "Esports Pro Jersey",
    kind: "TRY_ON",
    category: "Gaming",
    accent: "#10b981",
    secondaryAccent: "#047857",
    description: "Breathable team jersey with geometric shoulder stripes.",
    previewFilter: "saturate(1.15)",
    workerPresetKey: "outfits/esports_jersey.png",
  },
  {
    id: "outfit-05",
    name: "Retro Varsity Jacket",
    kind: "TRY_ON",
    category: "Streetwear",
    accent: "#ef4444",
    secondaryAccent: "#b91c1c",
    description: "Wool-and-leather varsity silhouette for skits and Shorts.",
    previewFilter: "saturate(1.18) contrast(1.06)",
    workerPresetKey: "outfits/retro_varsity.png",
  },
  {
    id: "outfit-06",
    name: "Minimalist Ribbed Knit",
    kind: "TRY_ON",
    category: "Editorial",
    accent: "#f59e0b",
    secondaryAccent: "#b45309",
    description: "Warm oatmeal crewneck sweater for tutorials and reviews.",
    previewFilter: "sepia(0.08) contrast(1.04)",
    workerPresetKey: "outfits/ribbed_knit.png",
  },
  {
    id: "outfit-07",
    name: "Tactical Utility Vest",
    kind: "TRY_ON",
    category: "Costume",
    accent: "#64748b",
    secondaryAccent: "#334155",
    description: "Multi-pocket matte olive rig for gaming and action sketches.",
    previewFilter: "contrast(1.12)",
    workerPresetKey: "outfits/tactical_vest.png",
  },
  {
    id: "outfit-08",
    name: "Vintage Indigo Denim",
    kind: "TRY_ON",
    category: "Casual",
    accent: "#3b82f6",
    secondaryAccent: "#1d4ed8",
    description: "Classic washed trucker jacket with brass stitching.",
    previewFilter: "saturate(1.12)",
    workerPresetKey: "outfits/vintage_denim.png",
  },
  {
    id: "outfit-09",
    name: "Velvet Evening Suit",
    kind: "TRY_ON",
    category: "Formal",
    accent: "#ec4899",
    secondaryAccent: "#be185d",
    description: "Deep burgundy velvet jacket for debuts and live events.",
    previewFilter: "contrast(1.12) saturate(1.15)",
    workerPresetKey: "outfits/velvet_formal.png",
  },
  {
    id: "outfit-10",
    name: "Neo-Tokyo Bomber",
    kind: "TRY_ON",
    category: "Streetwear",
    accent: "#06b6d4",
    secondaryAccent: "#0e7490",
    description: "Satin flight bomber with neon embroidered back panel.",
    previewFilter: "saturate(1.2) contrast(1.08)",
    workerPresetKey: "outfits/neotokyo_bomber.png",
  },
];

export const ALL_REFERENCES: ReferenceItem[] = [
  ...FACE_REFERENCES,
  ...STYLE_REFERENCES,
  ...OUTFIT_REFERENCES,
];

export function getReferenceById(id: string): ReferenceItem | undefined {
  return ALL_REFERENCES.find((item) => item.id === id);
}
