import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { acceptInvite } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { Button } from "@/components/ui";

export const Route = createFileRoute("/join/$token")({ component: Join });

function Join() {
  const { token } = Route.useParams();
  const { user, isPending } = useCurrentUserState();
  const { locale } = useLocale();
  const de = locale === "de";
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (isPending) return null;
  if (!user) return <RedirectToSignIn to="/obrt" />;
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-card">
        <h1 className="font-serif text-3xl">{de ? "Prihvati pozivnicu" : "Accept invite"}</h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          {de ? "Pridružujete se ovom obrtu s računom na koji ste prijavljeni." : "You will join this business with the account you are signed in with."}
        </p>
        <Button
          className="mt-4"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            acceptInvite({ data: { token } })
              .then(() => navigate({ to: "/app" }))
              .catch((error) => toast.error(errorText(error)))
              .finally(() => setBusy(false));
          }}
        >
          {de ? "Pridruži se" : "Join"}
        </Button>
      </div>
    </main>
  );
}
