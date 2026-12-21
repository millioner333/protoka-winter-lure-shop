import { createServerFn } from "@tanstack/react-start";

import { orderSchema, resolveLines } from "./catalog";

export const getOrderCaptcha = createServerFn({ method: "POST" })
  .handler(async () => {
    const { createCaptcha } = await import("./captcha.server");
    return createCaptcha(process.env["CAPTCHA_SIGNING_SECRET"] ?? "");
  });

export const submitOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderSchema.parse(d))
  .handler(async ({ data }) => {
    const { verifyCaptcha } = await import("./captcha.server");
    const id = verifyCaptcha(data.captchaToken, data.captchaAnswer, process.env["CAPTCHA_SIGNING_SECRET"] ?? "");
    if (data.website || !id) {
      return { ok: false as const, message: "Проверка не пройдена или устарела. Решите новый пример." };
    }
    // Prices come from the catalog on the server, never from the browser.
    const lines = resolveLines(data.items);
    const total = lines.reduce((sum, line) => sum + line.sumRub, 0);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("order_requests").insert({
      id,
      customer_name: data.name,
      phone: data.phone,
      comment: data.comment ? data.comment : null,
      items: lines,
      total_rub: total,
    });
    if (error) {
      if (error.code === "23505") {
        return { ok: false as const, message: "Этот пример уже использован. Обновите проверку." };
      }
      console.error("order_requests insert failed", error);
      return { ok: false as const };
    }
    const { sendTelegramOrder } = await import("./telegram.server");
    const notified = await sendTelegramOrder({ id, name: data.name, phone: data.phone, comment: data.comment, lines, total });
    // The saved order remains successful even when Telegram is temporarily unavailable.
    return { ok: true as const, notified };
  });
