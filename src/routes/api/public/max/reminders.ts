import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/max/reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        if (
          !z
            .object({ kind: z.literal("reminders") })
            .strict()
            .safeParse(raw).success
        ) {
          return new Response("Invalid body", { status: 400 });
        }
        try {
          const { processMaxReminders } = await import("@/lib/max-reminders.server");
          return Response.json(await processMaxReminders());
        } catch {
          console.error("MAX reminder batch failed");
          return new Response("Retry", { status: 503 });
        }
      },
    },
  },
});
