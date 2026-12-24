import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { z } from "zod";

export const Route = createFileRoute("/api/public/telegram/reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        let raw: unknown;
        try { raw = await request.json(); } catch { return new Response("Invalid JSON", { status: 400 }); }
        if (!z.object({ kind: z.literal("reminders") }).strict().safeParse(raw).success) return new Response("Invalid body", { status: 400 });
        try {
          const { processTelegramReminders } = await import("@/lib/telegram-reminders.server");
          return Response.json(await processTelegramReminders());
        } catch {
          console.error("Telegram reminder batch failed");
          return new Response("Retry", { status: 503 });
        }
      },
    },
  },
});