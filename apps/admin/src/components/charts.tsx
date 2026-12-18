import { useId, useState } from "react";

/** Dependency-free SVG charts. Colours come from the CSS tokens so they follow the theme. */

export type Point = { label: string; value: number };

const W = 640;
const H = 230;
const PAD = { l: 8, r: 8, t: 14, b: 28 };

function scale(values: number[]) {
  const max = Math.max(...values, 0);
  return max === 0 ? 1 : max * 1.12;
}

/** "2026-12-18" → "Dec 18", "09" → "9 AM". */
export function prettyLabel(label: string): string {
  if (/^\d{2}$/.test(label)) {
    const h = Number(label);
    return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
  }
  const [y, m, d] = label.split("-").map(Number);
  if (!y || !m || !d) return label;
  return new Date(y, m - 1, d).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
}

/** Tiny trend line for KPI cards. */
export function Sparkline({
  values,
  color = "var(--blue)",
}: {
  values: number[];
  color?: string;
}) {
  if (values.length < 2) return null;
  const max = scale(values);
  const w = 96;
  const h = 32;
  const d = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - (v / max) * (h - 6);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      className="spark"
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      aria-hidden
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** ▲ 12% / ▼ 4% against the previous period. */
export function Delta({
  current,
  previous,
  label,
}: {
  current: number;
  previous: number;
  label: string;
}) {
  let text: string;
  let tone: "up" | "down" | "flat" = "flat";
  if (previous === 0) {
    text = current > 0 ? "New" : "—";
    if (current > 0) tone = "up";
  } else {
    const pct = ((current - previous) / previous) * 100;
    tone = pct > 0.5 ? "up" : pct < -0.5 ? "down" : "flat";
    text = `${pct > 0 ? "▲" : pct < 0 ? "▼" : "•"} ${Math.abs(pct).toFixed(pct >= 100 ? 0 : 1)}%`;
  }
  return (
    <span className={`delta ${tone}`} title={`vs ${label}`}>
      {text}
      <small>vs {label}</small>
    </span>
  );
}

/** Smooth-ish area chart with hover tooltip. */
export function AreaChart({
  data,
  format,
  color = "var(--blue)",
}: {
  data: Point[];
  format: (n: number) => string;
  color?: string;
}) {
  const gid = useId();
  const [hover, setHover] = useState<number | null>(null);
  const max = scale(data.map((d) => d.value));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) =>
    PAD.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => PAD.t + ih - (v / max) * ih;
  const line = data
    .map(
      (d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`,
    )
    .join(" ");
  const area = data.length
    ? `${line} L${x(data.length - 1).toFixed(1)} ${PAD.t + ih} L${x(0).toFixed(1)} ${PAD.t + ih} Z`
    : "";
  const empty = data.every((d) => d.value === 0);
  const step = Math.max(1, Math.ceil(data.length / 6));
  const h = hover == null ? null : data[hover];

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Trend chart"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - PAD.l) / iw) * (data.length - 1));
          setHover(Math.min(data.length - 1, Math.max(0, i)));
        }}
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <line
            key={t}
            x1={PAD.l}
            x2={W - PAD.r}
            y1={PAD.t + ih * t}
            y2={PAD.t + ih * t}
            stroke="var(--line-2)"
            strokeDasharray={t === 1 ? undefined : "3 4"}
          />
        ))}
        {area && <path d={area} fill={`url(#${gid})`} />}
        {line && (
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {data.map((d, i) =>
          i % step === 0 || i === data.length - 1 ? (
            <text
              key={d.label}
              x={x(i)}
              y={H - 8}
              textAnchor={
                i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"
              }
              className="chart-x"
            >
              {prettyLabel(d.label)}
            </text>
          ) : null,
        )}
        {h && hover != null && (
          <>
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={PAD.t}
              y2={PAD.t + ih}
              stroke={color}
              strokeOpacity="0.35"
            />
            <circle
              cx={x(hover)}
              cy={y(h.value)}
              r="5"
              fill="var(--surface)"
              stroke={color}
              strokeWidth="2.5"
            />
          </>
        )}
      </svg>
      {h && hover != null && (
        <div
          className="chart-tip"
          style={{
            left: `${(x(hover) / W) * 100}%`,
            transform: `translateX(${hover > data.length * 0.7 ? "-100%" : hover < data.length * 0.3 ? "0" : "-50%"})`,
          }}
        >
          <span className="mut">{prettyLabel(h.label)}</span>
          <strong>{format(h.value)}</strong>
        </div>
      )}
      {empty && (
        <div className="chart-empty mut">No activity in this period</div>
      )}
    </div>
  );
}

/** Horizontal bars (e.g. bookings by status). */
export function Bars({
  items,
}: {
  items: { label: string; value: number; tone?: string }[];
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!items.length)
    return <div className="mut">No bookings in this period.</div>;
  return (
    <div className="bars">
      {items.map((i) => (
        <div key={i.label} className="bar-row">
          <div className="bar-top">
            <span>{i.label}</span>
            <span className="mut">
              <strong>{i.value}</strong> · {Math.round((i.value / total) * 100)}
              %
            </span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${(i.value / max) * 100}%`, background: i.tone }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
