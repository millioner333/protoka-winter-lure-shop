import { z } from "zod";

import { sendMaxMessage } from "./max-api.server";
import { deliverReminderBatch } from "./telegram-reminders.server";
import { APPROVED_DOCUMENT_VERSION, REMINDER_TEXT } from "./telegram-consent";

const jobSchema = z.object({
  id: z.string().uuid(),
  user_id: z.number().int().safe(),
  ordinal: z.number().int().min(1),
  request_id: z.string().uuid(),
});

export async function processMaxReminders() {
  if (!APPROVED_DOCUMENT_VERSION) return { enabled: false, processed: 0, sent: 0 };
  const token = process.env["MAX_BOT_TOKEN"];
  if (!token) throw new Error("MAX is not configured");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const deadline = AbortSignal.timeout(3500);
  const result = await deliverReminderBatch({
    claim: async () => {
      const { data, error } = await supabaseAdmin
        .rpc("claim_max_reminders", { p_limit: 4 })
        .abortSignal(deadline);
      if (error) throw new Error("Reminder claim failed");
      return z
        .array(jobSchema)
        .parse(data)
        .map((job) => ({
          id: job.id,
          chat_id: job.user_id,
          ordinal: job.ordinal,
          request_id: job.request_id,
        }));
    },
    isActive: async (id) => {
      const { data, error } = await supabaseAdmin
        .rpc("max_reminder_is_active", { p_id: id })
        .abortSignal(deadline);
      if (error) throw new Error("Reminder permission check failed");
      return data === true;
    },
    send: async (userId, text) => {
      await sendMaxMessage(token, userId, text, false, deadline);
      return true;
    },
    finish: async (id, delivered) => {
      const { error } = await supabaseAdmin
        .rpc("finish_max_reminder", { p_id: id, p_sent: delivered })
        .abortSignal(deadline);
      if (error) throw new Error("Reminder completion failed");
    },
  });
  return { enabled: true, ...result };
}
