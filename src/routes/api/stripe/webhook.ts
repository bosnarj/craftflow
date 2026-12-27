import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/stripe/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        try {
          const { handleStripeEvent } = await import("@/lib/craftflow/server/owner.server");
          await handleStripeEvent(raw, request.headers.get("stripe-signature"));
          return Response.json({ received: true });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Invalid webhook";
          return Response.json({ error: message }, { status: 400 });
        }
      },
    },
  },
});
