import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/ics/$token")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = new URL(request.url).pathname.split("/").pop() ?? "";
        const { icsForToken } = await import("@/lib/craftflow/server/public.server");
        const body = await icsForToken(token);
        if (!body) return new Response("Not found", { status: 404 });
        return new Response(body, {
          headers: {
            "content-type": "text/calendar; charset=utf-8",
            "content-disposition": "attachment; filename=craftflow.ics",
          },
        });
      },
    },
  },
});
