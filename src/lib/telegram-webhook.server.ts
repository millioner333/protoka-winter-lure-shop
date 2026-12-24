import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { advanceDialog, telegramUpdateSchema } from "./telegram-dialog";
import { advanceConsentDialog, APPROVED_DOCUMENT_VERSION, consentKeyboard } from "./telegram-consent";

export function webhookSecret(token: string) {
  return createHash("sha256").update(`protoka-telegram-webhook:${token}`).digest("hex");
}

export function validWebhookSecret(actual: string, token: string) {
  const left = Buffer.from(actual), right = Buffer.from(webhookSecret(token));
  return left.length === right.length && timingSafeEqual(left, right);
}

// The example is derived from the chat and the update that asked it, so nothing
// about it is kept in server memory and each wrong answer gets a new example.
export function chatCaptcha(secret: string, chatId: number, updateId: number) {
  if (!secret) throw new Error("Captcha is not configured");
  const hash = createHmac("sha256", secret).update(`telegram-captcha:${chatId}:${updateId}`).digest();
  const a = 1 + (hash[0] ?? 0) % 9, b = 1 + (hash[1] ?? 0) % 9;
  return { question: `${a} + ${b}`, answer: String(a + b) };
}

const deliverySchema = z.object({
  ignored: z.boolean().optional(), conflict: z.boolean().optional(),
  update_id: z.number().optional(), reply: z.string().optional(), owner_text: z.string().nullable().optional(),
  reply_sent: z.boolean().optional(), owner_sent: z.boolean().optional(),
});

async function sendMessage(token: string, chatId: number | string, text: string, withKeyboard = false) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true }, ...(withKeyboard ? { reply_markup: consentKeyboard(text) } : {}) }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) { console.error("Telegram dialog delivery failed", { status: response.status }); throw new Error("Telegram unavailable"); }
  const data = await response.json() as { ok?: boolean };
  if (data.ok !== true) throw new Error("Telegram rejected message");
}

export async function handleTelegramWebhook(request: Request): Promise<Response> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return new Response("Unavailable", { status: 503 });
  if (!validWebhookSecret(request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "", token)) return new Response("Unauthorized", { status: 401 });
  let raw: unknown;
  try { raw = await request.json(); } catch { return new Response("Invalid JSON", { status: 400 }); }
  const parsed = telegramUpdateSchema.safeParse(raw);
  if (!parsed.success) return new Response("Invalid update", { status: 400 });
  const { message, update_id } = parsed.data;
  if (!message || message.chat.type !== "private" || message.from?.is_bot) return Response.json({ ok: true });
  const chatId = message.chat.id;
  const text = message.contact
    ? (message.contact.user_id === message.from?.id ? message.contact.phone_number : "")
    : message.text ?? "";
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: state, error: readError } = await supabaseAdmin.from("telegram_sessions").select("step,customer_name,phone,last_update_id,legal_version,offer_accepted_at,privacy_accepted_at,reminders_opt_in").eq("chat_id", chatId).maybeSingle();
      if (readError) throw new Error("Session read failed");
      const version = APPROVED_DOCUMENT_VERSION;
      const captchaSecret = process.env["CAPTCHA_SIGNING_SECRET"] ?? "";
      const consentNext = version ? advanceConsentDialog(state, text, version, {
        question: chatCaptcha(captchaSecret, chatId, update_id).question,
        expected: state ? chatCaptcha(captchaSecret, chatId, state.last_update_id).answer : "",
      }) : null;
      const next = consentNext ?? advanceDialog(state, text);
      const args = {
        p_chat_id: chatId, p_update_id: update_id, p_expected: state?.last_update_id ?? -1,
        p_step: next.step, p_name: next.name, p_phone: next.phone, p_product: next.product as unknown as string, p_reply: next.reply,
      };
      const { data, error } = consentNext && version
        ? await supabaseAdmin.rpc("apply_telegram_consent_step", { ...args, p_event: consentNext.event, p_version: version, p_support: consentNext.support as unknown as string })
        : await supabaseAdmin.rpc("apply_telegram_step", args);
      if (error) throw new Error("Dialog save failed");
      const delivery = deliverySchema.parse(data);
      if (delivery.conflict) continue;
      if (delivery.ignored) return Response.json({ ok: true });
      if (delivery.owner_text && !delivery.owner_sent) {
        await sendMessage(token, "8619890195", delivery.owner_text);
        const { error: markError } = await supabaseAdmin.from("telegram_updates").update({ owner_sent: true }).eq("update_id", update_id);
        if (markError) throw new Error("Delivery mark failed");
      }
      if (delivery.reply && !delivery.reply_sent) {
        await sendMessage(token, chatId, delivery.reply, !!version);
        const { error: markError } = await supabaseAdmin.from("telegram_updates").update({ reply_sent: true }).eq("update_id", update_id);
        if (markError) throw new Error("Reply mark failed");
      }
      return Response.json({ ok: true });
    }
    return new Response("Retry", { status: 503 });
  } catch {
    // Do not log raw updates, customer data, provider URLs or credentials.
    console.error("Telegram webhook processing failed");
    return new Response("Retry", { status: 503 });
  }
}