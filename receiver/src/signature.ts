const TOLERANCE_SECONDS = 300;

/**
 * Checks the `X-BirchSeek-Signature` header against the raw body. `secret` is used as it is, with
 * its `whsec_` prefix.
 */
export async function verifySignature(
  body: Uint8Array<ArrayBuffer>,
  header: string | null | undefined,
  secret: string | null | undefined,
  now: number = Date.now(),
): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(",").map((part) => part.trim());
  const time = parts.find((part) => part.startsWith("t="))?.slice(2) ?? "";
  if (!/^\d{1,12}$/.test(time) || Math.abs(now / 1000 - Number(time)) > TOLERANCE_SECONDS) {
    return false;
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const prefix = encoder.encode(`${time}.`);
  const message = new Uint8Array(prefix.length + body.length);
  message.set(prefix);
  message.set(body, prefix.length);
  for (const part of parts) {
    const hex = /^v1=([\da-f]{64})$/i.exec(part)?.[1];
    if (!hex) continue;
    const signature = Uint8Array.from(hex.match(/../g)!, (byte) => parseInt(byte, 16));
    // `verify` compares in constant time.
    if (await crypto.subtle.verify("HMAC", key, signature, message)) return true;
  }
  return false;
}
