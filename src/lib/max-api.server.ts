import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { maxMessageAttachments } from "./max-dialog";

const MAX_API_BASE_URL = "https://platform-api.max.ru";

export function maxWebhookSecret(token: string) {
  return createHash("sha256").update(`protoka-max-webhook:${token}`).digest("hex");
}

export function validMaxWebhookSecret(actual: string, token: string) {
  const left = Buffer.from(actual);
  const right = Buffer.from(maxWebhookSecret(token));
  return left.length === right.length && timingSafeEqual(left, right);
}

export function maxCaptcha(secret: string, userId: number, updateKey: string) {
  if (!secret) throw new Error("Captcha is not configured");
  const hash = createHmac("sha256", secret).update(`max-captcha:${userId}:${updateKey}`).digest();
  const a = 1 + ((hash[0] ?? 0) % 9);
  const b = 1 + ((hash[1] ?? 0) % 9);
  return { question: `${a} + ${b}`, answer: String(a + b) };
}

export async function sendMaxMessage(
  token: string,
  userId: number,
  text: string,
  withKeyboard = false,
  signal?: AbortSignal,
) {
  const response = await fetch(
    `${MAX_API_BASE_URL}/messages?user_id=${userId}&disable_link_preview=true`,
    {
      method: "POST",
      headers: { Authorization: token, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        ...(withKeyboard ? { attachments: maxMessageAttachments(text) } : {}),
      }),
      signal: signal ?? AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) {
    console.error("MAX message delivery failed", { status: response.status });
    throw new Error("MAX unavailable");
  }
}
