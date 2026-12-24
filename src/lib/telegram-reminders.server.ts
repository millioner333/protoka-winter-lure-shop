import { z } from "zod";
import { APPROVED_DOCUMENT_VERSION, REMINDER_TEXT } from "./telegram-consent";

const jobSchema = z.object({ id: z.string().uuid(), chat_id: z.number().int().safe(), ordinal: z.number().int().min(1).max(3), request_id: z.string().uuid() });
export type ReminderJob = z.infer<typeof jobSchema>;
export type ReminderDependencies = {
  claim: () => Promise<ReminderJob[]>;
  isActive: (id: string) => Promise<boolean>;
  send: (chatId: number, text: string) => Promise<boolean>;
  finish: (id: string, sent: boolean) => Promise<void>;
};

// Claim before sending. Ambiguous delivery failures are not retried: Telegram's
// sendMessage has no idempotency key, so retrying may exceed three messages.
export async function deliverReminderBatch(deps: ReminderDependencies) {
  const jobs = await deps.claim();
  let sent = 0;
  for (let offset = 0; offset < jobs.length; offset += 2) {
    await Promise.all(jobs.slice(offset, offset + 2).map(async (job) => {
      if (!await deps.isActive(job.id)) return;
      let delivered = false;
      try { delivered = await deps.send(job.chat_id, REMINDER_TEXT); }
      catch { /* Never log Telegram URLs, tokens or customer messages. */ }
      await deps.finish(job.id, delivered);
      if (delivered) sent++;
    }));
  }
  return { processed: jobs.length, sent };
}

export async function processTelegramReminders() {
  if (!APPROVED_DOCUMENT_VERSION) return { enabled: false, processed: 0, sent: 0 };
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram is not configured");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const deadline = AbortSignal.timeout(3500);
  const result = await deliverReminderBatch({
    claim: async () => {
      const { data, error } = await supabaseAdmin.rpc("claim_telegram_reminders", { p_limit: 4 }).abortSignal(deadline);
      if (error) throw new Error("Reminder claim failed");
      return z.array(jobSchema).parse(data);
    },
    isActive: async (id) => {
      const { data, error } = await supabaseAdmin.rpc("telegram_reminder_is_active", { p_id: id }).abortSignal(deadline);
      if (error) throw new Error("Reminder permission check failed");
      return data === true;
    },
    send: async (chatId, text) => {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
        signal: deadline,
      });
      if (!response.ok) { console.error("Telegram reminder rejected", { status: response.status }); return false; }
      const data = await response.json() as { ok?: boolean };
      return data.ok === true;
    },
    finish: async (id, delivered) => {
      const { error } = await supabaseAdmin.rpc("finish_telegram_reminder", { p_id: id, p_sent: delivered }).abortSignal(deadline);
      if (error) throw new Error("Reminder completion failed");
    },
  });
  return { enabled: true, ...result };
}