import { createServerFn } from "@tanstack/react-start";

import { contactSchema } from "./contact";

export const submitContact = createServerFn({ method: "POST" })
  .inputValidator((d) => contactSchema.parse(d))
  .handler(async ({ data }) => {
    const { verifyCaptcha } = await import("./captcha.server");
    const id = verifyCaptcha(data.captchaToken, data.captchaAnswer, process.env["CAPTCHA_SIGNING_SECRET"] ?? "");
    if (data.website || !id) {
      return { ok: false as const, message: "Проверка не пройдена или устарела. Решите новый пример." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // The captcha id is the primary key, so a replayed challenge cannot insert or notify twice.
    const { error } = await supabaseAdmin.from("contact_requests").insert({
      id,
      customer_name: data.name,
      phone: data.phone,
      message: data.message ? data.message : null,
    });
    if (error) {
      if (error.code === "23505") {
        return { ok: false as const, message: "Этот пример уже использован. Обновите проверку." };
      }
      console.error("contact_requests insert failed", { code: error.code });
      return { ok: false as const, message: "Не удалось отправить заявку. Попробуйте ещё раз." };
    }
    const { sendTelegramContact } = await import("./telegram.server");
    const notified = await sendTelegramContact({
      id,
      name: data.name,
      phone: data.phone,
      ...(data.message ? { message: data.message } : {}),
    });
    // The saved request stays successful even when Telegram is temporarily unavailable.
    return { ok: true as const, notified };
  });
