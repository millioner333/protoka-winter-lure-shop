import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/max/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleMaxWebhook } = await import("@/lib/max-webhook.server");
        return handleMaxWebhook(request);
      },
    },
  },
});
