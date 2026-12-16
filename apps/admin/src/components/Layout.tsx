import { NavLink, Outlet } from "react-router-dom";
import type { Permission } from "@bluforce/shared";
import { useAuth } from "../auth/AuthProvider";

const NAV: {
  sec: string;
  items: { to: string; label: string; perm?: Permission }[];
}[] = [
  {
    sec: "Operations",
    items: [
      { to: "/", label: "Overview" },
      { to: "/bookings", label: "Bookings" },
      { to: "/disputes", label: "Disputes & reports" },
      { to: "/support", label: "Support inbox" },
    ],
  },
  {
    sec: "People",
    items: [
      { to: "/verification", label: "Pro verification", perm: "pros.verify" },
      { to: "/pros", label: "Pros" },
      { to: "/customers", label: "Customers" },
    ],
  },
  { sec: "Money", items: [{ to: "/payments", label: "Payments & payouts" }] },
  {
    sec: "Catalog & growth",
    items: [
      { to: "/services", label: "Services & areas" },
      { to: "/promos", label: "Promos & credits" },
      { to: "/reviews", label: "Reviews" },
    ],
  },
  { sec: "System", items: [{ to: "/settings", label: "Settings & team" }] },
];

export function Layout() {
  const { me, can, signOut } = useAuth();
  return (
    <div className="shell">
      <nav className="side" aria-label="Admin">
        <div className="brand">
          BLU<span>FORCE</span>
          <small>Admin</small>
        </div>
        {NAV.map((g) => (
          <div key={g.sec} style={{ display: "contents" }}>
            <div className="sec">{g.sec}</div>
            {g.items
              .filter((i) => !i.perm || can(i.perm))
              .map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === "/"}
                  className={({ isActive }) => (isActive ? "active" : "")}
                >
                  {i.label}
                </NavLink>
              ))}
          </div>
        ))}
        <div className="me">
          <div style={{ fontWeight: 800 }}>{me?.fullName ?? me?.email}</div>
          <div style={{ color: "#8F98B0", textTransform: "capitalize" }}>
            {me?.adminRole}
          </div>
          <button
            className="btn line"
            style={{ marginTop: 10, width: "100%" }}
            onClick={signOut}
          >
            Sign out
          </button>
        </div>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
