import { describe, expect, it } from "vitest";
import { DOCUMENT_VERSION } from "@/lib/telegram-consent";

// Uses isolated synthetic chats, never Telegram's transport, and removes only
// the rows created by this test. Run when server test credentials are available.
describe.skipIf(!process.env["SUPABASE_SERVICE_ROLE_KEY"])("Telegram consent transaction and reminder queue", () => {
  it("requires both consents, creates 3 timed jobs once and cancels them on stop", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const chatId = 9_000_000_000_000 + Math.floor(Math.random() * 1_000_000);
    let updateId = Date.now();
    let requestId: string | null = null;
    const apply = async (event: string, step: string, name = "", phone = "", product: string | null = null) => {
      const { data: state, error: readError } = await supabaseAdmin.from("telegram_sessions").select("last_update_id").eq("chat_id", chatId).maybeSingle();
      if (readError) throw readError;
      return supabaseAdmin.rpc("apply_telegram_consent_step", {
        p_chat_id: chatId, p_update_id: ++updateId, p_expected: state?.last_update_id ?? -1,
        p_event: event, p_version: DOCUMENT_VERSION, p_step: step, p_name: name, p_phone: phone,
        p_product: product as unknown as string, p_reply: "Integration fixture", p_support: null as unknown as string,
      });
    };
    try {
      expect((await apply("reset", "offer")).error).toBeNull();
      expect((await apply("form", "phone", "Тест")).error).not.toBeNull();
      expect((await apply("privacy", "reminders")).error).not.toBeNull();
      expect((await apply("offer", "privacy")).error).toBeNull();
      expect((await apply("form", "phone", "Тест")).error).not.toBeNull();
      expect((await apply("privacy", "reminders")).error).toBeNull();
      expect((await apply("reminders_yes", "name")).error).not.toBeNull();
      expect((await apply("reminders_yes", "captcha")).error).toBeNull();
      expect((await apply("form", "phone", "Тест")).error).not.toBeNull();
      expect((await apply("captcha", "name")).error).toBeNull();
      expect((await apply("form", "phone", "Тест очереди")).error).toBeNull();
      expect((await apply("form", "product", "Тест очереди", "+70000000000")).error).toBeNull();
      const created = await apply("form", "done", "Тест очереди", "+70000000000", "Мотыль");
      expect(created.error).toBeNull();
      requestId = (created.data as { request_id: string }).request_id;
      const { data: request, error: requestError } = await supabaseAdmin.from("contact_requests").select("created_at").eq("id", requestId).single();
      if (requestError) throw requestError;
      const { data: reminders, error: jobsError } = await supabaseAdmin.from("telegram_reminders").select("ordinal,due_at,id,status").eq("request_id", requestId).order("ordinal");
      if (jobsError) throw jobsError;
      expect(reminders.map((r) => [r.ordinal, Date.parse(r.due_at) - Date.parse(request.created_at), r.status])).toEqual([
        [1, 300_000, "queued"], [2, 600_000, "queued"], [3, 900_000, "queued"],
      ]);
      const repeated = await supabaseAdmin.rpc("apply_telegram_consent_step", {
        p_chat_id: chatId, p_update_id: updateId, p_expected: -1, p_event: "form", p_version: DOCUMENT_VERSION,
        p_step: "done", p_name: "Тест очереди", p_phone: "+70000000000", p_product: "Мотыль", p_reply: "fixture",
      });
      expect(repeated.error).toBeNull();
      expect((repeated.data as { request_id: string }).request_id).toBe(requestId);
      const count = await supabaseAdmin.from("telegram_reminders").select("id", { count: "exact", head: true }).eq("request_id", requestId);
      expect(count.count).toBe(3);
      const audit = await supabaseAdmin.from("telegram_consents").select("kind,accepted").eq("chat_id", chatId).order("created_at");
      expect(audit.data?.map((row) => [row.kind, row.accepted])).toEqual([["offer", true], ["privacy", true], ["reminders", true]]);
      // Simulate a claim on this fixture only; never claim the live queue.
      const firstJob = reminders[0];
      if (!firstJob) throw new Error("Missing fixture reminder");
      const claimed = await supabaseAdmin.from("telegram_reminders").update({ status: "sending", claimed_at: new Date().toISOString() }).eq("id", firstJob.id);
      expect(claimed.error).toBeNull();
      expect((await supabaseAdmin.rpc("telegram_reminder_is_active", { p_id: firstJob.id })).data).toBe(true);
      expect((await apply("stop", "done", "Тест очереди", "+70000000000")).error).toBeNull();
      const active = await supabaseAdmin.rpc("telegram_reminder_is_active", { p_id: firstJob.id });
      expect(active.data).toBe(false);
      const stopped = await supabaseAdmin.from("telegram_reminders").select("status").eq("request_id", requestId);
      expect(stopped.data?.map((r) => r.status)).toEqual(["cancelled", "cancelled", "cancelled"]);
    } finally {
      if (!requestId) {
        const result = await supabaseAdmin.from("telegram_updates").select("request_id").eq("chat_id", chatId);
        requestId = result.data?.find((row) => row.request_id)?.request_id ?? null;
      }
      if (requestId) {
        const removed = await supabaseAdmin.from("contact_requests").delete().eq("id", requestId);
        if (removed.error) throw removed.error;
      }
      for (const table of ["telegram_consents", "telegram_updates", "telegram_sessions"] as const) {
        const removed = await supabaseAdmin.from(table).delete().eq("chat_id", chatId);
        if (removed.error) throw removed.error;
      }
    }
  }, 30_000);
});