"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  ChevronRight,
  ExternalLink,
  FileText,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Package,
  PlusSquare,
  Settings,
  ShoppingCart,
  KeyRound,
  ShieldAlert,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** false → ჯერ არ აშენებულა; ბმულის ნაცვლად "მალე" ჩანს, 404-ს ვერიდებით */
  ready?: boolean;
};

const MENU: NavItem[] = [
  /*
    ⚠ შეკვეთები პირველია განზრახ: ეს ერთადერთი ეკრანია, სადაც დაგვიანება
    ფულს აკლებს — ხელმოწერილი განვადება უნდა გაიგზავნოს და კრედოს
    კაბინეტში მოინიშნოს (იხ. docs/stage-2-roadmap.md §3.4).
  */
  { label: "შეკვეთები", href: "/admin/orders", icon: ShoppingCart, ready: true },
  { label: "ანალიტიკა", href: "/admin/analytics", icon: BarChart3, ready: true },
  { label: "პროდუქტები", href: "/admin/products", icon: Package, ready: true },
  { label: "პროდუქტის დამატება", href: "/admin/products/new", icon: PlusSquare, ready: true },
  { label: "კატეგორიები", href: "/admin/categories", icon: LayoutGrid, ready: true },
];

const SETTINGS: NavItem[] = [
  { label: "ბლოგი", href: "/admin/blog", icon: FileText, ready: true },
  { label: "მთავარი გვერდი", href: "/admin/settings/home", icon: LayoutGrid, ready: true },
  { label: "საიტის პარამეტრები", href: "/admin/settings/general", icon: Settings, ready: true },
  { label: "მენეჯერები", href: "/admin/settings/managers", icon: Users, ready: true },
  { label: "პაროლის შეცვლა", href: "/admin/settings/password", icon: KeyRound, ready: true },
];

const LEADS_HREF = "/admin/leads";

function NavLink({
  item,
  active,
  onNavigate,
  badge,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
  badge?: number;
}) {
  const Icon = item.icon;
  const base =
    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors";

  if (item.ready === false) {
    return (
      <span className={`${base} cursor-default text-muted/70`}>
        <Icon className="h-4 w-4 shrink-0" />
        {item.label}
        <span className="ml-auto text-2xs text-muted">მალე</span>
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`${base} ${
        active
          ? "bg-accent-soft text-accent"
          : "text-body hover:bg-surface-alt hover:text-ink"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {item.label}
      {badge !== undefined && badge > 0 ? (
        <span className="ml-auto flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-2xs font-bold text-accent-ink">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : (
        active && <ChevronRight className="ml-auto h-3 w-3" />
      )}
    </Link>
  );
}

function Sidebar({ onClose, newLeads }: { onClose?: () => void; newLeads: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.replace("/admin/login");
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-5">
        <span className="text-sm font-semibold tracking-wide text-ink">
          Geo Marti
          <span className="ml-1.5 font-normal text-muted">Admin</span>
        </span>
        {onClose && (
          <button onClick={onClose} className="text-muted hover:text-ink lg:hidden">
            <X className="h-5 w-5" />
            <span className="sr-only">დახურვა</span>
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 pt-1 text-2xs uppercase tracking-widest text-muted">მენიუ</p>
        {MENU.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href}
            onNavigate={onClose}
          />
        ))}

        <NavLink
          item={{ label: "მოთხოვნები", href: LEADS_HREF, icon: Bell, ready: true }}
          active={pathname === LEADS_HREF}
          onNavigate={onClose}
          badge={newLeads}
        />

        <p className="px-3 pb-2 pt-4 text-2xs uppercase tracking-widest text-muted">
          გვერდები და პარამეტრები
        </p>
        {SETTINGS.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href}
            onNavigate={onClose}
          />
        ))}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-border p-3">
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm text-muted transition-colors hover:bg-surface-alt hover:text-ink"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          საჯარო გვერდი
        </Link>
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm text-muted transition-colors hover:bg-danger-soft hover:text-danger"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          გასვლა
        </button>
      </div>
    </div>
  );
}

function FullScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-alt p-6">
      {children}
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newLeads, setNewLeads] = useState(0);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAdmin, loading, signOut } = useAuth();

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (!loading && !isAdmin && !isLoginPage) {
      router.replace("/admin/login");
    }
  }, [isAdmin, loading, isLoginPage, router]);

  /*
    ახალი მოთხოვნების badge — real-time, ამიტომ კლიენტის SDK.

    ⚠ `limit` აუცილებელია: მსმენელი ყოველ დამატებაზე ხელახლა კითხულობს
    შესაბამის დოკუმენტებს და გახსნილი ადმინკა მთელი დღე მუშაობს. badge-ს
    ზუსტი რიცხვი 99-ს შემდეგ ისედაც არ სჭირდება.
  */
  useEffect(() => {
    if (!isAdmin) return;
    const q = query(collection(db, "leads"), where("status", "==", "new"), limit(100));
    return onSnapshot(
      q,
      (snap) => setNewLeads(snap.size),
      () => setNewLeads(0),
    );
  }, [isAdmin]);

  if (isLoginPage) return <>{children}</>;

  if (loading) {
    return (
      <FullScreen>
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
      </FullScreen>
    );
  }

  // შესულია, მაგრამ admins-ში არ არის — მდუმარე გადამისამართების ნაცვლად ვეუბნებით
  if (user && !isAdmin) {
    return (
      <FullScreen>
        <div className="max-w-sm rounded-lg border border-border bg-surface p-6 text-center shadow-card">
          <ShieldAlert className="mx-auto h-8 w-8 text-danger" />
          <h1 className="mt-3 text-lg font-semibold text-ink">წვდომა შეზღუდულია</h1>
          <p className="mt-2 text-sm text-body">
            ანგარიში <span className="text-ink">{user.email}</span> მართვის პანელში არ არის
            დამატებული.
          </p>
          <button
            onClick={() => signOut()}
            className="mt-5 w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
          >
            სხვა ანგარიშით შესვლა
          </button>
        </div>
      </FullScreen>
    );
  }

  if (!isAdmin) {
    // გადამისამართება მიმდინარეობს
    return (
      <FullScreen>
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
      </FullScreen>
    );
  }

  return (
    <div className="flex min-h-screen bg-surface-alt">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-surface lg:flex">
        <Sidebar newLeads={newLeads} />
      </aside>

      {drawerOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-surface lg:hidden">
            <Sidebar onClose={() => setDrawerOpen(false)} newLeads={newLeads} />
          </aside>
        </>
      )}

      <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col lg:pl-60">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 shadow-card lg:hidden">
          <button
            onClick={() => setDrawerOpen(true)}
            className="relative text-body transition-colors hover:text-ink"
            aria-label="მენიუს გახსნა"
          >
            <Menu className="h-5 w-5" />
            {newLeads > 0 && (
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent" />
            )}
          </button>
          <span className="text-sm font-semibold tracking-wide text-ink">
            Geo Marti
            <span className="ml-1.5 font-normal text-muted">Admin</span>
          </span>
        </div>

        <div className="flex-1 overflow-x-hidden p-4 lg:p-8">{children}</div>
      </div>
    </div>
  );
}
