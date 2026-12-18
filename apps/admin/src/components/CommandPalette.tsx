import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, Search } from "lucide-react";

export type PaletteItem = {
  id: string;
  label: string;
  group: string;
  icon: ReactNode;
  run: () => void;
};

/** Ctrl/⌘ + K quick-jump: type to filter, ↑/↓ to move, Enter to go, Esc to close. */
export function CommandPalette({
  items,
  onClose,
}: {
  items: PaletteItem[];
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useNavigate(); // keeps the palette mounted inside the router context
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s
      ? items.filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(s))
      : items;
  }, [items, q]);
  useEffect(() => input.current?.focus(), []);
  useEffect(() => setIdx(0), [q]);
  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>(`[data-i="${idx}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [idx]);
  const go = (i?: PaletteItem) => {
    if (!i) return;
    onClose();
    i.run();
  };
  return (
    <div className="cmd-bg" onMouseDown={onClose}>
      <div
        className="cmd"
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          else if (e.key === "ArrowDown") {
            e.preventDefault();
            setIdx((n) => Math.min(n + 1, shown.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setIdx((n) => Math.max(n - 1, 0));
          } else if (e.key === "Enter") go(shown[idx]);
        }}
      >
        <div className="cmd-input">
          <Search size={18} aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Jump to a page or action…"
            aria-label="Search"
          />
          <kbd>Esc</kbd>
        </div>
        <div className="cmd-list" ref={list} role="listbox">
          {shown.length === 0 && (
            <div className="cmd-empty mut">No matches for “{q}”.</div>
          )}
          {shown.map((it, i) => (
            <button
              key={it.id}
              data-i={i}
              role="option"
              aria-selected={i === idx}
              className={`cmd-item${i === idx ? " on" : ""}`}
              onMouseMove={() => setIdx(i)}
              onClick={() => go(it)}
            >
              <span className="cmd-ico">{it.icon}</span>
              <span className="cmd-label">{it.label}</span>
              <span className="cmd-group">{it.group}</span>
              {i === idx && <CornerDownLeft size={14} aria-hidden />}
            </button>
          ))}
        </div>
        <div className="cmd-foot mut">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}
