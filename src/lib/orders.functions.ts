import { createServerFn } from "@tanstack/react-start";

import { orderSchema, resolveLines } from "./catalog";

export const submitOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderSchema.parse(d))
  .handler(async ({ data }) => {
    // Prices come from the catalog on the server, never from the browser.
    const lines = resolveLines(data.items);
    const total = lines.reduce((sum, line) => sum + line.sumRub, 0);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("order_requests").insert({
      customer_name: data.name,
      phone: data.phone,
      comment: data.comment ? data.comment : null,
      items: lines,
      total_rub: total,
    });
    if (error) {
      console.error("order_requests insert failed", error);
      return { ok: false as const };
    }
    return { ok: true as const };
  });
