import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const fail = `${url.origin}/app/integrations?google=error`;
        if (!code || !state) return Response.redirect(fail, 302);
        try {
          const { finishGoogleConnect } = await import("@/lib/craftflow/server/google.server");
          await finishGoogleConnect(url.origin, code, state);
          return Response.redirect(`${url.origin}/app/integrations?google=connected`, 302);
        } catch {
          return Response.redirect(fail, 302);
        }
      },
    },
  },
});
