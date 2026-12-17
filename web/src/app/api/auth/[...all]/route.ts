import { NextRequest, NextResponse } from "next/server";
import { getNeonAuthBaseUrl } from "@/lib/neon-auth";

async function proxyToNeonAuth(
  req: NextRequest,
  context: { params: Promise<{ all: string[] }> }
) {
  try {
    const { all } = await context.params;
    const baseUrl = getNeonAuthBaseUrl();
    const targetUrl = new URL(`${baseUrl}/${all.join("/")}`);
    req.nextUrl.searchParams.forEach((value, key) => {
      targetUrl.searchParams.set(key, value);
    });

    const headers = new Headers();
    const cookie = req.headers.get("cookie");
    if (cookie) headers.set("cookie", cookie);
    const contentType = req.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
    const origin = req.headers.get("origin");
    if (origin) headers.set("origin", origin);
    headers.set("accept", "application/json");

    const body =
      req.method !== "GET" && req.method !== "HEAD"
        ? await req.arrayBuffer()
        : undefined;

    const upstream = await fetch(targetUrl.toString(), {
      method: req.method,
      headers,
      body,
      redirect: "manual",
    });

    const responseHeaders = new Headers();
    const upstreamContentType = upstream.headers.get("content-type");
    if (upstreamContentType) {
      responseHeaders.set("content-type", upstreamContentType);
    }

    // Forward all Set-Cookie headers cleanly (stripping Domain so localhost/app domain accepts them)
    const setCookies =
      typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : [];

    for (const rawCookie of setCookies) {
      const rewritten = rawCookie
        .replace(/;\s*Domain=[^;]+/gi, "")
        .replace(/;\s*SameSite=None/gi, "; SameSite=Lax");
      responseHeaders.append("set-cookie", rewritten);
    }

    const responseBody = await upstream.arrayBuffer();
    return new NextResponse(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("Neon Auth proxy error:", err);
    return NextResponse.json(
      { error: "Authentication service unavailable" },
      { status: 502 }
    );
  }
}

export const GET = proxyToNeonAuth;
export const POST = proxyToNeonAuth;
export const PUT = proxyToNeonAuth;
export const DELETE = proxyToNeonAuth;
export const PATCH = proxyToNeonAuth;
