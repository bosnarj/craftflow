import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";
import { deleteWorkspace, exportData, listNotifications, updateSettings } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { useWorkspace } from "@/components/chrome";
import { Button, Field, Input } from "@/components/ui";

export const Route = createFileRoute("/app/settings")({ component: SettingsPage });

function SettingsPage() {
  const { data, reload } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const navigate = useNavigate();
  const [notes, setNotes] = useState<Awaited<ReturnType<typeof listNotifications>>>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const settings = data.settings;
  useEffect(() => { listNotifications().then(setNotes).catch(() => undefined); }, []);

  async function toggle(key: keyof typeof settings, value: boolean) {
    const next = { ...settings, [key]: value };
    try {
      await updateSettings({ data: next });
      await reload();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  const rows: { key: keyof typeof settings; en: string; de: string }[] = [
    { key: "notifyNewRequest", en: "Email the business about new requests", de: "Obavijesti obrt o novim zahtjevima" },
    { key: "notifyMedia", en: "Email when new files arrive", de: "Obavijest kad stignu nove datoteke" },
    { key: "notifyCustomerUpdate", en: "Email when a customer updates a request", de: "Obavijest kad kupac ažurira zahtjev" },
    { key: "notifyInspection", en: "Email when an inspection is booked", de: "Obavijest kad se zakaže obilazak" },
    { key: "notifyCancellation", en: "Email when a booking is cancelled", de: "Obavijest kad se rezervacija otkaže" },
    { key: "customerEmails", en: "Send customer emails when a mail provider is connected", de: "Šalji e-mail kupcima kad je povezana pošta" },
  ];

  return (
    <div className="grid gap-5">
      <h1 className="font-serif text-4xl">{de ? "Postavke" : "Settings"}</h1>
      <section className="grid gap-2 rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{de ? "Obavijesti" : "Notifications"}</h2>
        {rows.map((row) => (
          <label key={row.key} className="flex items-center justify-between gap-3 text-sm">
            <span>{de ? row.de : row.en}</span>
            <input type="checkbox" checked={settings[row.key]} onChange={(event) => void toggle(row.key, event.target.checked)} />
          </label>
        ))}
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">{de ? "Zapis poruka" : "Message log"}</h2>
        {notes.map((note) => (
          <article key={note.id} className="rounded-2xl border border-line bg-surface p-3 text-sm">
            <p className="font-semibold">{note.subject}</p>
            <p className="text-xs text-ink-soft">{note.status} · {note.toEmail} · {note.audience}</p>
            <p className="mt-1 whitespace-pre-wrap leading-6">{note.body}</p>
          </article>
        ))}
      </section>
      <section className="grid gap-2 rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{de ? "Promijeni lozinku" : "Change password"}</h2>
        <Field label={de ? "Trenutna lozinka" : "Current password"}><Input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></Field>
        <Field label={de ? "Nova lozinka" : "New password"}><Input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></Field>
        <Button onClick={() => authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }).then((result) => {
          if (result.error) throw new Error(result.error.message);
          toast.success(de ? "Lozinka je promijenjena." : "Password changed.");
        }).catch((error) => toast.error(errorText(error)))}>{de ? "Spremi" : "Save"}</Button>
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">{de ? "Vaši podaci" : "Your data"}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => exportData().then((payload) => {
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = "craftflow-export.json";
            anchor.click();
            URL.revokeObjectURL(url);
          }).catch((error) => toast.error(errorText(error)))}>{de ? "Izvezi" : "Export"}</Button>
          {data.role === "owner" ? (
            <Button variant="danger" onClick={() => {
              if (!confirm(de ? "Trajno obrisati obrt, zahtjeve, fotografije i kupce?" : "Delete the business, requests, photos, and customers permanently?")) return;
              deleteWorkspace().then(() => navigate({ to: "/onboarding" })).catch((error) => toast.error(errorText(error)));
            }}>{de ? "Obriši obrt" : "Delete business"}</Button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
