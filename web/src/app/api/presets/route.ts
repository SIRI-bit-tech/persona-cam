import { NextResponse } from "next/server";
import {
  FACE_REFERENCES,
  STYLE_REFERENCES,
  OUTFIT_REFERENCES,
  ALL_REFERENCES,
} from "@/lib/presets";

export async function GET() {
  return NextResponse.json({
    total: ALL_REFERENCES.length,
    counts: {
      faces: FACE_REFERENCES.length,
      styles: STYLE_REFERENCES.length,
      outfits: OUTFIT_REFERENCES.length,
    },
    faces: FACE_REFERENCES,
    styles: STYLE_REFERENCES,
    outfits: OUTFIT_REFERENCES,
  });
}
