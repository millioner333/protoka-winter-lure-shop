import { z } from "zod";

import { maxCaptcha, sendMaxMessage, validMaxWebhookSecret } from "./max-api.server";
import { extractMaxDialogEvent, maxUpdateSchema } from "./max-dialog";
import { sendTelegramText } from "./telegram.server";
import { advanceConsentDialog, APPROVED_DOCUMENT_VERSION } from "./telegram-consent";

const deliverySchema = z.object({
  ignored: z.boolean().optional(),
  conflict: z.boolean().optional(),
  update_key: z.string().optional(),
  reply: z.string().optional(),
  owner_text: z.string().nullable().optional(),
  reply_sent: z.boolean().optional(),
  owner_sent: z.boolean().optional(),
});

export async function handleMaxWebhook(request: Request): Promise<Response> {
  const token = process.env["MAX_BOT_TOKEN"];
  if (!token) return new Response("Unavailable", { status: 503 });
  if (!validMaxWebhookSecret(request.headers.get("X-Max-Bot-Api-Secret") ?? "", token)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const parsed = maxUpdateSchema.safeParse(raw);
  if (!parsed.success) return new Response("Invalid update", { status: 400 });
  const event = extractMaxDialogEvent(parsed.data);
  if (!event) return Response.json({ ok: true });

  const version = APPROVED_DOCUMENT_VERSION;
  if (!version) return new Response("Unavailable", { status: 503 });

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: state, error: readError } = await supabaseAdmin
        .from("max_sessions")
        .select(
          "step,customer_name,phone,last_update_key,last_update_at,legal_version,offer_accepted_at,privacy_accepted_at,reminders_opt_in",
        )
        .eq("user_id", event.userId)
        .maybeSingle();
      if (readError) throw new Error("Session read failed");

      const captchaSecret = process.env["CAPTCHA_SIGNING_SECRET"] ?? "";
      const dialogState = state ? { ...state, last_update_id: 0 } : null;
      const dialogNext = advanceConsentDialog(dialogState, event.text, version, {
        question: maxCaptcha(captchaSecret, event.userId, event.updateKey).question,
        expected: state
          ? maxCaptcha(captchaSecret, event.userId, state.last_update_key).answer
          : "",
      });
      const next = event.silent ? { ...dialogNext, reply: "" } : dialogNext;
      const { data, error } = await supabaseAdmin.rpc("apply_max_consent_step", {
        p_user_id: event.userId,
        p_update_key: event.updateKey,
        p_update_at: event.updateAt,
        p_expected_key: state?.last_update_key ?? "",
        p_event: next.event,
        p_version: version,
        p_step: next.step,
        p_name: next.name,
        p_phone: next.phone,
        p_product: next.product as unknown as string,
        p_reply: next.reply,
        p_support: next.support as unknown as string,
      });
      if (error) throw new Error("Dialog save failed");
      const delivery = deliverySchema.parse(data);
      if (delivery.conflict) continue;
      if (delivery.ignored) return Response.json({ ok: true });

      if (delivery.owner_text && !delivery.owner_sent) {
        if (!(await sendTelegramText(delivery.owner_text)))
          throw new Error("Owner delivery failed");
        const { error: markError } = await supabaseAdmin
          .from("max_updates")
          .update({ owner_sent: true })
          .eq("update_key", event.updateKey);
        if (markError) throw new Error("Delivery mark failed");
      }
      if (delivery.reply && !delivery.reply_sent) {
        await sendMaxMessage(token, event.userId, delivery.reply, true);
        const { error: markError } = await supabaseAdmin
          .from("max_updates")
          .update({ reply_sent: true })
          .eq("update_key", event.updateKey);
        if (markError) throw new Error("Reply mark failed");
      }
      return Response.json({ ok: true });
    }
    return new Response("Retry", { status: 503 });
  } catch {
    // Do not log raw updates, customer data, provider URLs or credentials.
    console.error("MAX webhook processing failed");
    return new Response("Retry", { status: 503 });
  }
}
