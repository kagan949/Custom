import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BLOB_PATH = "ascend/backup.json";

/**
 * Optional cloud backup backed by Vercel Blob.
 *
 * The site works completely offline-first without it: IndexedDB is the source of
 * truth. When BLOB_READ_WRITE_TOKEN is present on the Vercel project, the user can
 * additionally push a snapshot and pull it on another device (manual sync).
 */

async function loadBlobSdk() {
  try {
    return await import("@vercel/blob");
  } catch {
    return null;
  }
}

function token(): string | undefined {
  return process.env.BLOB_READ_WRITE_TOKEN;
}

function errorResponse(status: number, message: string) {
  return new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const wantsDownload = searchParams.get("download") === "1";

  if (!token()) {
    return NextResponse.json({
      configured: false,
      enabled: false,
      hasData: false,
      updatedAt: null,
      sizeBytes: null,
      url: null,
    });
  }

  const sdk = await loadBlobSdk();
  if (!sdk) {
    return NextResponse.json({
      configured: false,
      enabled: false,
      hasData: false,
      updatedAt: null,
      sizeBytes: null,
      url: null,
      error: "The @vercel/blob package is not installed.",
    });
  }

  try {
    const listing = await sdk.list({ prefix: "ascend/", limit: 1 });
    const blob = listing.blobs.find((item) => item.pathname === BLOB_PATH) ?? listing.blobs[0];

    if (!blob) {
      return NextResponse.json({
        configured: true,
        enabled: true,
        hasData: false,
        updatedAt: null,
        sizeBytes: null,
        url: null,
      });
    }

    if (!wantsDownload) {
      return NextResponse.json({
        configured: true,
        enabled: true,
        hasData: true,
        updatedAt: blob.uploadedAt.toISOString(),
        sizeBytes: blob.size,
        url: blob.url,
      });
    }

    const file = await fetch(blob.url, { cache: "no-store" });
    if (!file.ok) return errorResponse(502, "Could not download the cloud snapshot.");
    const text = await file.text();
    return new NextResponse(text, {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(
      500,
      `Cloud storage error: ${error instanceof Error ? error.message : "unknown"}`,
    );
  }
}

export async function POST(request: Request) {
  if (!token()) return errorResponse(412, "Cloud backup is not configured on this deployment.");
  const sdk = await loadBlobSdk();
  if (!sdk) return errorResponse(412, "The @vercel/blob package is not installed.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "Body must be valid JSON.");
  }

  if (!body || typeof body !== "object") return errorResponse(400, "Body must be a JSON object.");
  const payload = body as { app?: string; data?: unknown };
  if (payload.app !== "ASCEND" || typeof payload.data !== "object") {
    return errorResponse(422, "This is not an ASCEND backup payload.");
  }

  try {
    const blob = await sdk.put(BLOB_PATH, JSON.stringify(body), {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
    return NextResponse.json({
      configured: true,
      enabled: true,
      hasData: true,
      updatedAt: new Date().toISOString(),
      sizeBytes: JSON.stringify(body).length,
      url: blob.url,
    });
  } catch (error) {
    return errorResponse(
      500,
      `Upload failed: ${error instanceof Error ? error.message : "unknown"}`,
    );
  }
}

export async function DELETE() {
  if (!token()) return errorResponse(412, "Cloud backup is not configured on this deployment.");
  const sdk = await loadBlobSdk();
  if (!sdk) return errorResponse(412, "The @vercel/blob package is not installed.");

  try {
    const listing = await sdk.list({ prefix: "ascend/" });
    if (listing.blobs.length) {
      await sdk.del(listing.blobs.map((blob) => blob.url));
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(
      500,
      `Delete failed: ${error instanceof Error ? error.message : "unknown"}`,
    );
  }
}
