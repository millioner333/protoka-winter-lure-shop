import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, randomUUID } from "node:crypto";

const TTL = 5 * 60 * 1000;

function key(secret: string) {
  if (!secret) throw new Error("Captcha is not configured");
  return createHash("sha256").update(secret).digest();
}

export function createCaptcha(secret: string, now = Date.now()) {
  const a = randomInt(1, 10);
  const b = randomInt(1, 10);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify({ answer: a + b, expires: now + TTL, id: randomUUID() })),
    cipher.final(),
  ]);
  return {
    question: `${a} + ${b}`,
    token: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url"),
  };
}

export function verifyCaptcha(token: string, answer: string, secret: string, now = Date.now()): string | null {
  try {
    if (!/^\d{1,2}$/.test(answer.trim()) || token.length > 512) return null;
    const bytes = Buffer.from(token, "base64url");
    if (bytes.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(secret), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const payload = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()) as {
      answer: number; expires: number; id: string;
    };
    if (payload.expires <= now || payload.expires > now + TTL || payload.answer !== Number(answer)) return null;
    if (typeof payload.id !== "string" || !/^[0-9a-f-]{36}$/.test(payload.id)) return null;
    return payload.id;
  } catch {
    return null;
  }
}