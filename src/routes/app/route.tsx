import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DashboardFrame } from "@/components/chrome";

export const Route = createFileRoute("/app")({
  component: () => (
    <DashboardFrame>
      <Outlet />
    </DashboardFrame>
  ),
});
