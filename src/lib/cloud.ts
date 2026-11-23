/**
 * Client helpers for the optional cloud backup (Vercel Blob).
 * The app is fully functional without it — IndexedDB remains the source of truth.
 */

export interface CloudStatus {
  configured: boolean;
  enabled: boolean;
  hasData: boolean;
  updatedAt: string | null;
  sizeBytes: number | null;
  url: string | null;
  error?: string;
}

const STATUS_TIMEOUT_MS = 12_000;

async function parseJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(text.slice(0, 180) || `Request failed (${response.status})`);
  }
}

export async function fetchCloudStatus(): Promise<CloudStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STATUS_TIMEOUT_MS);
  try {
    const response = await fetch("/api/backup", { cache: "no-store", signal: controller.signal });
    if (!response.ok) {
      return {
        configured: false,
        enabled: false,
        hasData: false,
        updatedAt: null,
        sizeBytes: null,
        url: null,
        error: (await response.text()).slice(0, 180) || `HTTP ${response.status}`,
      };
    }
    return await parseJson<CloudStatus>(response);
  } catch (error) {
    return {
      configured: false,
      enabled: false,
      hasData: false,
      updatedAt: null,
      sizeBytes: null,
      url: null,
      error: error instanceof Error ? error.message : "Cloud status unavailable",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadCloudBackup(payload: unknown): Promise<CloudStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch("/api/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text.slice(0, 200) || `Upload failed (${response.status})`);
    }
    return await parseJson<CloudStatus>(response);
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadCloudBackup<T>(): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch("/api/backup?download=1", { cache: "no-store", signal: controller.signal });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(text.slice(0, 200) || `Download failed (${response.status})`);
    }
    return await parseJson<T>(response);
  } finally {
    clearTimeout(timer);
  }
}

export async function deleteCloudBackup(): Promise<void> {
  const response = await fetch("/api/backup", { method: "DELETE" });
  if (!response.ok) {
    throw new Error((await response.text()).slice(0, 200) || "Delete failed");
  }
}
