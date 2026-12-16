import { useState, type ReactNode } from "react";
import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { statusTone } from "../lib/format";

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
        <div className="lbl">{label}</div>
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
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`card stat${className ? ` ${className}` : ""}`}>
      <div className="lbl">{label}</div>
      <div className="d stat-val">{value}</div>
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
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="row">
      {options.map((o) => (
        <button
          key={o.value}
          className={`chip ${o.value === value ? "on" : ""}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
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
  return (
    <div
      className="row"
      style={{ justifyContent: "space-between", paddingTop: 12 }}
    >
      <span className="mut">{total} total</span>
      <div className="row">
        <button
          className="btn line"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        <span className="mut">
          Page {page} of {pages}
        </span>
        <button
          className="btn line"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function State({
  loading,
  error,
  empty,
  children,
}: {
  loading: boolean;
  error: unknown;
  empty?: boolean;
  children: ReactNode;
}) {
  if (loading) return <p className="mut">Loading…</p>;
  if (error)
    return (
      <div className="notice error">
        {error instanceof Error ? error.message : "Couldn’t load this."}
      </div>
    );
  if (empty) return <p className="mut">Nothing here.</p>;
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

/** Mutation helper that invalidates the given query keys on success. */
export function useAction<V>(
  fn: (v: V) => Promise<unknown>,
  invalidate: QueryKey[],
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all(invalidate.map((k) => qc.invalidateQueries({ queryKey: k }))),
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
