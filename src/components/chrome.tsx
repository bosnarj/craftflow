import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  FolderKanban,
  Images,
  LayoutDashboard,
  ClipboardList,
  Menu,
  Plug,
  Settings,
  Star,
  Users,
  Wrench,
  X,
  Inbox,
  Globe,
} from "lucide-react";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getWorkspace } from "@/lib/craftflow/api";
import { useLocale, type Locale } from "@/lib/craftflow/locale";
import { cn } from "@/lib/cn";

type WorkspaceData = Awaited<ReturnType<typeof getWorkspace>>;

type WorkspaceContext = {
  data: Extract<WorkspaceData, { business: { id: string } }>;
  reload: () => Promise<void>;
};

const Ctx = createContext<WorkspaceContext | null>(null);

export function useWorkspace() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Workspace missing");
  return ctx;
}

export function MarketingHeader() {
  const { user, isPending } = useCurrentUserState();
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4">
      <Link to="/" className="font-serif text-xl tracking-tight text-ink">
        CraftFlow
      </Link>
      <div className="flex items-center gap-2">
        <Link to="/search" search={{ q: undefined, where: undefined, category: undefined, sort: "recommended", page: 1, verified: undefined, instant: undefined, remote: undefined, rating: undefined, radius: undefined }} className="hidden text-sm font-semibold sm:inline">
          Pretraga
        </Link>
        <Link to="/become-a-partner" className="hidden text-sm font-semibold sm:inline">Za obrte</Link>
        {isPending ? <div className="h-11 w-28 animate-pulse rounded-xl bg-line" /> : null}
        {!isPending && user ? (
          <Link to="/account" className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
            Moj račun
          </Link>
        ) : null}
        {!isPending && !user ? (
          <>
            <Link to="/korisnik" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border border-line bg-surface px-2.5 text-xs font-semibold text-ink sm:px-3 sm:text-sm">
              Prijava
            </Link>
            <Link to="/obrt" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-ink px-2.5 text-xs font-semibold text-paper sm:px-3 sm:text-sm">
              Poslovni račun
            </Link>
          </>
        ) : null}
      </div>
    </header>
  );
}

const NAV = [
  { to: "/app", icon: LayoutDashboard, en: "Pregled", de: "Pregled", exact: true },
  { to: "/app/requests", icon: Inbox, en: "Zahtjevi", de: "Zahtjevi" },
  { to: "/app/upiti", icon: ClipboardList, en: "Upiti", de: "Upiti" },
  { to: "/app/calendar", icon: CalendarDays, en: "Kalendar", de: "Kalendar" },
  { to: "/app/customers", icon: Users, en: "Kupci", de: "Kupci" },
  { to: "/app/services", icon: Wrench, en: "Usluge", de: "Usluge" },
  { to: "/app/portfolio", icon: Images, en: "Radovi", de: "Radovi" },
  { to: "/app/reviews", icon: Star, en: "Recenzije", de: "Recenzije" },
  { to: "/app/analytics", icon: BarChart3, en: "Statistika", de: "Statistika" },
  { to: "/app/website", icon: Globe, en: "Profil", de: "Profil" },
  { to: "/app/team", icon: FolderKanban, en: "Tim", de: "Tim" },
  { to: "/app/integrations", icon: Plug, en: "Poveznice", de: "Poveznice" },
  { to: "/app/subscription", icon: CreditCard, en: "Pretplata", de: "Pretplata" },
  { to: "/app/settings", icon: Settings, en: "Postavke", de: "Postavke" },
] as const;

export function DashboardFrame({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const { locale } = useLocale();
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  async function reload() {
    const next = await getWorkspace();
    setData(next);
    setLoading(false);
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getWorkspace()
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (isPending || (user && loading)) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper">
        <div className="h-10 w-40 animate-pulse rounded-xl bg-line" />
      </div>
    );
  }
  if (!user) return <RedirectToSignIn to="/obrt" />;
  if (!data?.business) return <Navigate to="/onboarding" />;

  const full = data as WorkspaceContext["data"];
  return (
    <Ctx.Provider value={{ data: full, reload }}>
      <div className="min-h-screen bg-paper text-ink lg:grid lg:grid-cols-[240px_1fr]">
        <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface lg:flex">
          <NavBody locale={locale} pathname={pathname} name={full.business.name} />
        </aside>
        <div>
          <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
            <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center" onClick={() => setOpen(true)} aria-label="Menu">
              <Menu className="size-5" />
            </button>
            <span className="truncate font-serif">{full.business.name}</span>
            <UserButton />
          </div>
          {open ? (
            <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(false)}>
              <div className="h-full w-72 bg-surface p-3" onClick={(event) => event.stopPropagation()}>
                <button type="button" className="mb-2 inline-flex min-h-11 min-w-11 items-center justify-center" onClick={() => setOpen(false)} aria-label="Close">
                  <X className="size-5" />
                </button>
                <NavBody locale={locale} pathname={pathname} name={full.business.name} onNavigate={() => setOpen(false)} />
              </div>
            </div>
          ) : null}
          <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        </div>
      </div>
    </Ctx.Provider>
  );
}

function NavBody({
  locale,
  pathname,
  name,
  onNavigate,
}: {
  locale: Locale;
  pathname: string;
  name: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-3 py-4">
        <Link to="/" className="font-serif text-lg" onClick={onNavigate}>
          CraftFlow
        </Link>
        <p className="mt-1 truncate text-xs text-ink-soft">{name}</p>
      </div>
      <nav className="grid gap-1 overflow-y-auto px-2 pb-4">
        {NAV.map((item) => {
          const active = ("exact" in item && item.exact) ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium",
                active ? "bg-accent-soft text-accent" : "text-ink hover:bg-paper",
              )}
            >
              <Icon className="size-4" />
              {locale === "de" ? item.de : item.en}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto hidden items-center justify-end gap-2 border-t border-line px-3 py-3 lg:flex">
        <UserButton />
      </div>
    </div>
  );
}
