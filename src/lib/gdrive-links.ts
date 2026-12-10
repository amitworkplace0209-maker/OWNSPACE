/** Return a safe Google Drive view URL, with a canonical fallback for real file IDs. */
export function getDriveViewLink(
  fileId: string,
  webViewLink?: string | null,
  webContentLink?: string | null
): string | null {
  for (const candidate of [webViewLink, webContentLink]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      const googleHost =
        url.hostname === "drive.google.com" ||
        url.hostname === "docs.google.com" ||
        url.hostname.endsWith(".google.com");
      if (url.protocol === "https:" && googleHost) return url.toString();
    } catch {
      // Ignore malformed values and use a canonical Drive URL below.
    }
  }

  const id = fileId.trim();
  return id ? `https://drive.google.com/open?id=${encodeURIComponent(id)}` : null;
}
