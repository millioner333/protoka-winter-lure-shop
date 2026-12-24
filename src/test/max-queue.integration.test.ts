import { describe, expect, it } from "vitest";

import { DOCUMENT_VERSION } from "@/lib/telegram-consent";

// Uses isolated synthetic users, never MAX transport, and removes only fixture rows.
describe.skipIf(!process.env["SUPABASE_SERVICE_ROLE_KEY"])(
  "MAX consent transaction and reminder queue",
  () => {
    it("requires both consents, creates three timed jobs and cancels them on stop", async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const userId = 9_000_000_000_000 + Math.floor(Math.random() * 1_000_000);
      const startedAt = Date.now();
      let sequence = 0;
      let requestId: string | null = null;
      const apply = async (
        event: string,
        step: string,
        name = "",
        phone = "",
        product: string | null = null,
      ) => {
        const { data: state, error: readError } = await supabaseAdmin
          .from("max_sessions")
          .select("last_update_key")
          .eq("user_id", userId)
          .maybeSingle();
        if (readError) throw readError;
        sequence += 1;
        return supabaseAdmin.rpc("apply_max_consent_step", {
          p_user_id: userId,
          p_update_key: `fixture:${userId}:${sequence}`,
          p_update_at: startedAt + sequence,
          p_expected_key: state?.last_update_key ?? "",
          p_event: event,
          p_version: DOCUMENT_VERSION,
          p_step: step,
          p_name: name,
          p_phone: phone,
          p_product: product as unknown as string,
          p_reply: "Integration fixture",
          p_support: null as unknown as string,
        });
      };
      try {
        expect((await apply("reset", "offer")).error).toBeNull();
        expect((await apply("form", "phone", "Тест")).error).not.toBeNull();
        expect((await apply("offer", "privacy")).error).toBeNull();
        expect((await apply("form", "phone", "Тест")).error).not.toBeNull();
        expect((await apply("privacy", "reminders")).error).toBeNull();
        expect((await apply("reminders_yes", "name")).error).not.toBeNull();
        expect((await apply("reminders_yes", "captcha")).error).toBeNull();
        expect((await apply("captcha", "name")).error).toBeNull();
        expect((await apply("form", "phone", "Тест очереди")).error).toBeNull();
        expect((await apply("form", "product", "Тест очереди", "+70000000000")).error).toBeNull();
        const created = await apply("form", "done", "Тест очереди", "+70000000000", "Мотыль");
        expect(created.error).toBeNull();
        requestId = (created.data as { request_id: string }).request_id;
        const { data: request, error: requestError } = await supabaseAdmin
          .from("contact_requests")
          .select("created_at")
          .eq("id", requestId)
          .single();
        if (requestError) throw requestError;
        const { data: reminders, error: jobsError } = await supabaseAdmin
          .from("max_reminders")
          .select("ordinal,due_at,id,status")
          .eq("request_id", requestId)
          .order("ordinal");
        if (jobsError) throw jobsError;
        expect(
          reminders.map((row) => [
            row.ordinal,
            Date.parse(row.due_at) - Date.parse(request.created_at),
            row.status,
          ]),
        ).toEqual([
          [1, 300_000, "queued"],
          [2, 600_000, "queued"],
          [3, 900_000, "queued"],
        ]);
        const firstJob = reminders[0];
        if (!firstJob) throw new Error("Missing fixture reminder");
        const claimed = await supabaseAdmin
          .from("max_reminders")
          .update({ status: "sending", claimed_at: new Date().toISOString() })
          .eq("id", firstJob.id);
        expect(claimed.error).toBeNull();
        expect(
          (await supabaseAdmin.rpc("max_reminder_is_active", { p_id: firstJob.id })).data,
        ).toBe(true);
        expect((await apply("stop", "done", "Тест очереди", "+70000000000")).error).toBeNull();
        expect(
          (await supabaseAdmin.rpc("max_reminder_is_active", { p_id: firstJob.id })).data,
        ).toBe(false);
        const stopped = await supabaseAdmin
          .from("max_reminders")
          .select("status")
          .eq("request_id", requestId);
        expect(stopped.data?.map((row) => row.status)).toEqual([
          "cancelled",
          "cancelled",
          "cancelled",
        ]);
      } finally {
        if (!requestId) {
          const result = await supabaseAdmin
            .from("max_updates")
            .select("request_id")
            .eq("user_id", userId);
          requestId = result.data?.find((row) => row.request_id)?.request_id ?? null;
        }
        if (requestId) {
          const removed = await supabaseAdmin.from("contact_requests").delete().eq("id", requestId);
          if (removed.error) throw removed.error;
        }
        for (const table of ["max_consents", "max_updates", "max_sessions"] as const) {
          const removed = await supabaseAdmin.from(table).delete().eq("user_id", userId);
          if (removed.error) throw removed.error;
        }
      }
    }, 30_000);
  },
);
