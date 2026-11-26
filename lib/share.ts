/**
 * Share links without a server: the snippet's Markdown is deflate-compressed
 * and base64url-encoded into the URL hash (`/play/#s=1.<data>`).
 * The hash never reaches the server, so GitHub Pages never sees the snippet.
 */

const PREFIX = "1.";

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function encodeShare(markdown: string): Promise<string> {
  const packed = await pipe(new TextEncoder().encode(markdown), new CompressionStream("deflate-raw"));
  return PREFIX + toBase64Url(packed);
}

/** Throws if the data is not a valid share payload. */
export async function decodeShare(data: string): Promise<string> {
  if (!data.startsWith(PREFIX)) throw new Error("Unknown share link version.");
  const bytes = await pipe(fromBase64Url(data.slice(PREFIX.length)), new DecompressionStream("deflate-raw"));
  return new TextDecoder().decode(bytes);
}
