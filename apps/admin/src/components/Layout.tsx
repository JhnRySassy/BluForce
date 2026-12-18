import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Bell,
  CalendarCheck,
  ChevronDown,
  HardHat,
  LayoutDashboard,
  LifeBuoy,
  Layers,
  LogOut,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  Star,
  Sun,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import type { Permission } from "@bluforce/shared";
import { useAuth } from "../auth/AuthProvider";
import { api } from "../lib/api";
import type { Overview } from "../lib/types";
import { CommandPalette, type PaletteItem } from "./CommandPalette";
import { useTheme } from "./theme";

type Badge = "verification" | "disputes" | "payments" | "bookings";
type NavItem = {
  to: string;
  label: string;
  icon: ReactNode;
  perm?: Permission;
  badge?: Badge;
};
const ICON = 18;
const NAV: { sec: string; items: NavItem[] }[] = [
  {
    sec: "Operations",
    items: [
      { to: "/", label: "Overview", icon: <LayoutDashboard size={ICON} /> },
      {
        to: "/bookings",
        label: "Bookings",
        icon: <CalendarCheck size={ICON} />,
        badge: "bookings",
      },
      {
        to: "/disputes",
        label: "Disputes & reports",
        icon: <ShieldAlert size={ICON} />,
        badge: "disputes",
      },
      {
        to: "/support",
        label: "Support inbox",
        icon: <LifeBuoy size={ICON} />,
      },
    ],
  },
  {
    sec: "People",
    items: [
      {
        to: "/verification",
        label: "Pro verification",
        icon: <BadgeCheck size={ICON} />,
        perm: "pros.verify",
        badge: "verification",
      },
      { to: "/pros", label: "Pros", icon: <HardHat size={ICON} /> },
      { to: "/customers", label: "Customers", icon: <Users size={ICON} /> },
    ],
  },
  {
    sec: "Money",
    items: [
      {
        to: "/payments",
        label: "Payments & payouts",
        icon: <Wallet size={ICON} />,
        badge: "payments",
      },
    ],
  },
  {
    sec: "Catalog & growth",
    items: [
      {
        to: "/services",
        label: "Services & areas",
        icon: <Layers size={ICON} />,
      },
      {
        to: "/promos",
        label: "Promos & credits",
        icon: <Ticket size={ICON} />,
      },
      { to: "/reviews", label: "Reviews", icon: <Star size={ICON} /> },
    ],
  },
  {
    sec: "System",
    items: [
      {
        to: "/settings",
        label: "Settings & team",
        icon: <Settings size={ICON} />,
      },
    ],
  },
];

const initials = (s?: string | null) =>
  (s ?? "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export function Layout() {
  const { me, can, signOut } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("bf-admin-side");
    // First visit on a tablet-sized screen: start icon-only to leave room for the content.
    return saved === null ? window.innerWidth < 1100 : saved === "1";
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();

  const attention = useQuery({
    queryKey: ["nav-attention"],
    queryFn: () => api.get<Overview>("/admin/overview", { range: "today" }),
    refetchInterval: 60_000,
    select: (o) => o.needsAttention,
  });
  const counts: Record<Badge, number> = {
    verification: attention.data?.applicationsWaiting ?? 0,
    disputes: attention.data?.openDisputes ?? 0,
    payments: attention.data?.payoutsToApproveCount ?? 0,
    bookings: attention.data?.unmatchedOver10Min ?? 0,
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) =>
      !menuRef.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [menu]);

  const groups = NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.perm || can(i.perm)),
  })).filter((g) => g.items.length);

  const items = useMemo<PaletteItem[]>(
    () => [
      ...groups.flatMap((g) =>
        g.items.map((i) => ({
          id: i.to,
          label: i.label,
          group: g.sec,
          icon: i.icon,
          run: () => nav(i.to),
        })),
      ),
      {
        id: "theme",
        label:
          theme.resolved === "dark"
            ? "Switch to light mode"
            : "Switch to dark mode",
        group: "Appearance",
        icon:
          theme.resolved === "dark" ? (
            <Sun size={ICON} />
          ) : (
            <Moon size={ICON} />
          ),
        run: theme.toggle,
      },
      {
        id: "signout",
        label: "Sign out",
        group: "Account",
        icon: <LogOut size={ICON} />,
        run: () => void signOut(),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me, nav, theme.resolved, theme.toggle],
  );

  const current =
    groups
      .flatMap((g) => g.items)
      .find((i) =>
        i.to === "/" ? pathname === "/" : pathname.startsWith(i.to),
      )?.label ?? "Admin";

  return (
    <div
      className={`shell${collapsed ? " collapsed" : ""}${mobileOpen ? " mobile-open" : ""}`}
    >
      <nav className="side" aria-label="Admin">
        <div className="brand">
          <span className="brand-mark">B</span>
          <span className="brand-text">
            BLU<span>FORCE</span>
            <small>Admin</small>
          </span>
        </div>
        {groups.map((g) => (
          <div key={g.sec} style={{ display: "contents" }}>
            <div className="sec">{g.sec}</div>
            {g.items.map((i) => {
              const n = i.badge ? counts[i.badge] : 0;
              return (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === "/"}
                  title={collapsed ? i.label : undefined}
                  className={({ isActive }) => (isActive ? "active" : "")}
                >
                  <span className="nav-ico">{i.icon}</span>
                  <span className="nav-label">{i.label}</span>
                  {n > 0 && (
                    <span
                      className="nav-badge"
                      aria-label={`${n} need attention`}
                    >
                      {n > 99 ? "99+" : n}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
        <button
          className="side-toggle"
          onClick={() => {
            const next = !collapsed;
            setCollapsed(next);
            // Only an explicit choice is remembered; the tablet default stays automatic.
            localStorage.setItem("bf-admin-side", next ? "1" : "0");
          }}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen size={ICON} />
          ) : (
            <PanelLeftClose size={ICON} />
          )}
          <span className="nav-label">Collapse</span>
        </button>
      </nav>
      {mobileOpen && (
        <div className="side-scrim" onClick={() => setMobileOpen(false)} />
      )}

      <div className="content">
        <header className="topbar">
          <button
            className="icon-btn menu-btn"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={18} />
          </button>
          <div className="crumbs">
            <span className="mut">BLUFORCE</span>
            <span className="mut">/</span>
            <strong>{current}</strong>
          </div>
          <button className="search-trigger" onClick={() => setPalette(true)}>
            <Search size={16} aria-hidden />
            <span>Search or jump to…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="top-actions">
            <button
              className="icon-btn"
              aria-label={
                theme.resolved === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={theme.resolved === "dark" ? "Light mode" : "Dark mode"}
              onClick={theme.toggle}
            >
              {theme.resolved === "dark" ? (
                <Sun size={18} />
              ) : (
                <Moon size={18} />
              )}
            </button>
            <button
              className="icon-btn bell"
              aria-label={`${total} items need attention`}
              title={total ? `${total} items need attention` : "All caught up"}
              onClick={() => nav("/")}
            >
              <Bell size={18} />
              {total > 0 && <span className="dot" />}
            </button>
            <div className="user" ref={menuRef}>
              <button
                className="user-btn"
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu((m) => !m)}
              >
                <span className="avatar">
                  {initials(me?.fullName ?? me?.email)}
                </span>
                <span className="user-meta">
                  <strong>{me?.fullName ?? me?.email}</strong>
                  <small>{me?.adminRole}</small>
                </span>
                <ChevronDown size={14} aria-hidden />
              </button>
              {menu && (
                <div className="menu" role="menu">
                  <div className="menu-head">
                    <strong>{me?.fullName ?? "Admin"}</strong>
                    <span className="mut">{me?.email}</span>
                  </div>
                  <div className="menu-theme" role="group" aria-label="Theme">
                    <span className="lbl">Theme</span>
                    <div className="seg">
                      {(
                        [
                          ["light", "Light", <Sun key="l" size={14} />],
                          ["dark", "Dark", <Moon key="d" size={14} />],
                          ["system", "Auto", <Monitor key="s" size={14} />],
                        ] as const
                      ).map(([v, label, icon]) => (
                        <button
                          key={v}
                          className={`seg-btn${theme.pref === v ? " on" : ""}`}
                          aria-pressed={theme.pref === v}
                          onClick={() => theme.set(v)}
                        >
                          {icon}
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button role="menuitem" onClick={() => void signOut()}>
                    <LogOut size={16} aria-hidden /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main">
          <Outlet />
        </main>
      </div>
      {palette && (
        <CommandPalette items={items} onClose={() => setPalette(false)} />
      )}
    </div>
  );
}
