import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Inbox, Search, X } from "lucide-react";
import { statusTone } from "../lib/format";
import { useToast } from "./feedback";

export function Pill({ value, label }: { value: string; label?: string }) {
  return (
    <span className={`pill ${statusTone(value)}`}>
      {label ?? value.replace(/_/g, " ")}
    </span>
  );
}

export function PageHead({
  label,
  title,
  actions,
}: {
  label: string;
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="head">
      <div>
        {/* Internal screen ids like "W8 · " are design references, not for the admin to read. */}
        <div className="lbl">{label.replace(/^W\d+\s*·\s*/, "")}</div>
        <h1>{title}</h1>
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  className,
  delta,
  spark,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
  /** e.g. <Delta …/> shown under the value. */
  delta?: ReactNode;
  /** e.g. <Sparkline …/> shown at the top right. */
  spark?: ReactNode;
}) {
  return (
    <div className={`card stat${className ? ` ${className}` : ""}`}>
      <div className="stat-top">
        <div className="lbl">{label}</div>
        {spark}
      </div>
      <div className="d stat-val">{value}</div>
      {delta}
      {sub && <div className="mut stat-sub">{sub}</div>}
    </div>
  );
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={`seg-btn${o.value === value ? " on" : ""}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count != null && <span className="seg-n">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Search box with a leading icon and a clear button. */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  width = 280,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  width?: number;
}) {
  return (
    <div className="search" style={{ maxWidth: width }}>
      <Search size={16} aria-hidden />
      <input
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          className="search-x"
          aria-label="Clear search"
          onClick={() => onChange("")}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="pager">
      <span className="mut">
        Showing{" "}
        <strong>
          {from}–{to}
        </strong>{" "}
        of <strong>{total}</strong>
      </span>
      <div className="row" style={{ gap: 8 }}>
        <button
          className="icon-btn"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <span className="mut">
          Page {page} of {pages}
        </span>
        <button
          className="icon-btn"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

/** Shimmering placeholder rows shown while a list loads. */
export function Skeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="skel" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel-row">
          <span className="skel-bar" style={{ width: "18%" }} />
          <span className="skel-bar" style={{ width: "28%" }} />
          <span className="skel-bar" style={{ width: "20%" }} />
          <span className="skel-bar" style={{ width: "12%" }} />
        </div>
      ))}
    </div>
  );
}

/** Friendly empty state with an icon, a title and an optional hint. */
export function Empty({
  title = "Nothing here yet",
  hint,
}: {
  title?: string;
  hint?: string;
}) {
  return (
    <div className="empty">
      <div className="empty-ico">
        <Inbox size={22} aria-hidden />
      </div>
      <strong>{title}</strong>
      {hint && <span className="mut">{hint}</span>}
    </div>
  );
}

export function State({
  loading,
  error,
  empty,
  emptyTitle,
  emptyHint,
  children,
}: {
  loading: boolean;
  error: unknown;
  empty?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
  children: ReactNode;
}) {
  if (loading) return <Skeleton />;
  if (error)
    return (
      <div className="notice error">
        {error instanceof Error ? error.message : "Couldn’t load this."}
      </div>
    );
  if (empty) return <Empty title={emptyTitle} hint={emptyHint} />;
  return <>{children}</>;
}

export function KV({ k, v }: { k: ReactNode; v: ReactNode }) {
  return (
    <div className="kv">
      <span className="mut">{k}</span>
      <span style={{ textAlign: "right", fontWeight: 700 }}>{v}</span>
    </div>
  );
}

/** Modal with a form; `onSubmit` returning a promise keeps it open until it resolves. */
export function Modal({
  title,
  children,
  onClose,
  onSubmit,
  submitLabel = "Confirm",
  danger,
  disabled,
}: {
  title: string;
  children?: ReactNode;
  onClose: () => void;
  onSubmit: () => Promise<unknown>;
  submitLabel?: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{title}</h2>
        {children}
        {err && <div className="notice error">{err}</div>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn line" onClick={onClose}>
            Cancel
          </button>
          <button
            className={`btn ${danger ? "danger" : ""}`}
            disabled={busy || disabled}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                await onSubmit();
                onClose();
              } catch (e) {
                setErr(e instanceof Error ? e.message : "Failed");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Working…" : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Right-hand side drawer for longer forms: sections scroll, header and footer stay put.
 * Esc / backdrop closes it, focus moves in on open and returns on close.
 */
export function Drawer({
  title,
  subtitle,
  children,
  onClose,
  onSubmit,
  submitLabel = "Save",
  disabled,
  dirty,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
  onClose: () => void;
  onSubmit: () => Promise<unknown>;
  submitLabel?: string;
  disabled?: boolean;
  dirty?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    panel.current
      ?.querySelector<HTMLElement>("input, select, textarea")
      ?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="drawer-bg" onClick={onClose}>
      <aside
        ref={panel}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <div className="mut drawer-sub">{subtitle}</div>}
          </div>
          <button
            className="icon-btn"
            aria-label="Close"
            onClick={onClose}
            type="button"
          >
            ✕
          </button>
        </header>
        <div className="drawer-body">{children}</div>
        <footer className="drawer-foot">
          {err && <div className="notice error">{err}</div>}
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="mut drawer-dirty">
              {dirty ? "● Unsaved changes" : ""}
            </span>
            <div className="row">
              <button className="btn line" onClick={onClose} type="button">
                Cancel
              </button>
              <button
                className="btn"
                disabled={busy || disabled}
                type="button"
                onClick={async () => {
                  setBusy(true);
                  setErr(null);
                  try {
                    await onSubmit();
                    onClose();
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : "Failed");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Saving…" : submitLabel}
              </button>
            </div>
          </div>
        </footer>
      </aside>
    </div>
  );
}

/**
 * Read-mostly detail drawer: header with avatar + status, tabs, scrolling body. Esc/backdrop closes.
 * `children` receives the active tab id.
 */
export function DetailDrawer({
  title,
  subtitle,
  badge,
  tabs,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  tabs: { id: string; label: string }[];
  onClose: () => void;
  children: (tab: string) => ReactNode;
}) {
  const [tab, setTab] = useState(tabs[0]!.id);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <div className="drawer-bg" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-head">
          <div className="row" style={{ flexWrap: "nowrap", gap: 14 }}>
            <span className="avatar lg">{initials || "?"}</span>
            <div>
              <h2>{title}</h2>
              <div className="row" style={{ gap: 8, marginTop: 4 }}>
                {badge}
                {subtitle && <span className="mut drawer-sub">{subtitle}</span>}
              </div>
            </div>
          </div>
          <button
            className="icon-btn"
            aria-label="Close"
            onClick={onClose}
            type="button"
          >
            ✕
          </button>
        </header>
        <div className="tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`tab${tab === t.id ? " on" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="drawer-body">{children(tab)}</div>
      </aside>
    </div>
  );
}

/** A titled group of fields inside a Drawer. */
export function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="dsec">
      <div className="dsec-head">
        <div className="lbl">{title}</div>
        {hint && <div className="mut dsec-hint">{hint}</div>}
      </div>
      <div className="dsec-body">{children}</div>
    </section>
  );
}

/** Mutation helper that invalidates the given query keys on success. */
export function useAction<V>(
  fn: (v: V) => Promise<unknown>,
  invalidate: QueryKey[],
  /** Toast shown on success; a function can describe what the variables did. */
  success?: string | ((v: V) => string),
) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_d, v) => {
      if (success) toast(typeof success === "function" ? success(v) : success);
      return Promise.all(
        invalidate.map((k) => qc.invalidateQueries({ queryKey: k })),
      );
    },
    onError: (e) =>
      toast(e instanceof Error ? e.message : "Something went wrong.", "error"),
  });
}

export const Field = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <label className="f">
    {label}
    {children}
  </label>
);
