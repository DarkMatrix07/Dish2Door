// Stock photos are saved with a fixed large width. Asking their server for the size the
// slot needs saves most of the download on a phone. Our own uploads are already shrunk
// when they are saved, so they pass through unchanged.
export function sizedImage(url: string, width: number) {
  if (!/^https:\/\/images\.(unsplash|pexels)\.com\//.test(url)) return url;
  try {
    const sized = new URL(url);
    sized.searchParams.set("w", String(width));
    sized.searchParams.set("q", "70");
    // A saved height would fight the new width.
    sized.searchParams.delete("h");
    return sized.toString();
  } catch {
    return url;
  }
}
