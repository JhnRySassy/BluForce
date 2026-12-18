import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { dt } from "../lib/format";
import { useAuth } from "../auth/AuthProvider";
import { PageHead, State, useAction } from "../components/ui";

interface Thread {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  lastMessage: string;
  fromSupport: boolean;
  at: string;
}
interface Msg {
  id: string;
  fromSupport: boolean;
  body: string;
  createdAt: string;
}

/** Support inbox: chats customers and pros start from "Talk to us". */
export function SupportPage() {
  const { can } = useAuth();
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const threads = useQuery({
    queryKey: ["support"],
    queryFn: () => api.get<Thread[]>("/admin/support"),
    refetchInterval: 15_000,
  });
  const chat = useQuery({
    queryKey: ["support", open],
    queryFn: () => api.get<Msg[]>(`/admin/support/${open}`),
    enabled: !!open,
    refetchInterval: 10_000,
  });
  const reply = useAction(
    (v: { userId: string; body: string }) =>
      api.post(`/admin/support/${v.userId}/reply`, { body: v.body }),
    [["support"]],
  );
  const current = threads.data?.find((t) => t.userId === open);
  const send = () => {
    const body = text.trim();
    if (!open || !body) return;
    reply.mutate({ userId: open, body }, { onSuccess: () => setText("") });
  };
  return (
    <>
      <PageHead label="Support" title="Support inbox" />
      <div className={`support-grid${open ? " has-open" : ""}`}>
        <div className="card support-list">
          <State
            loading={threads.isLoading}
            error={threads.error}
            empty={!threads.data?.length}
          >
            {threads.data?.map((t) => (
              <button
                key={t.userId}
                onClick={() => setOpen(t.userId)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "12px 4px",
                  border: 0,
                  borderBottom: "1px solid var(--line-2)",
                  background:
                    open === t.userId ? "var(--fill-hover)" : "transparent",
                  cursor: "pointer",
                }}
              >
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <strong>
                    {t.name ?? t.email ?? t.phone ?? "Unknown user"}
                  </strong>
                  <span className="mut" style={{ fontSize: 12 }}>
                    {dt(t.at)}
                  </span>
                </div>
                <div className="mut" style={{ fontSize: 13 }}>
                  {t.fromSupport ? "Support: " : ""}
                  {t.lastMessage.slice(0, 70)}
                </div>
                {!t.fromSupport && (
                  <span className="pill warn" style={{ marginTop: 4 }}>
                    Needs reply
                  </span>
                )}
              </button>
            ))}
          </State>
        </div>
        <div className="card support-chat">
          {!open ? (
            <p className="mut">Select a conversation.</p>
          ) : (
            <>
              <button
                className="btn line sm back-btn"
                onClick={() => setOpen(null)}
              >
                ← Inbox
              </button>
              <h3 style={{ marginTop: 0 }}>
                {current?.name ?? current?.email ?? "Conversation"}
                <span className="mut" style={{ fontSize: 13, fontWeight: 400 }}>
                  {current?.phone ? ` · ${current.phone}` : ""}
                  {current?.email ? ` · ${current.email}` : ""}
                </span>
              </h3>
              <State loading={chat.isLoading} error={chat.error}>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    maxHeight: 420,
                    overflowY: "auto",
                    marginBottom: 12,
                  }}
                >
                  {chat.data?.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: m.fromSupport ? "flex-end" : "flex-start",
                        maxWidth: "75%",
                        padding: "8px 12px",
                        borderRadius: 14,
                        background: m.fromSupport
                          ? "var(--btn-bg)"
                          : "var(--fill-2)",
                        color: m.fromSupport ? "var(--btn-fg)" : "inherit",
                      }}
                    >
                      {m.body}
                      <div style={{ fontSize: 11, opacity: 0.6 }}>
                        {dt(m.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </State>
              {can("bookings.manage") ? (
                <>
                  <textarea
                    className="in"
                    rows={3}
                    placeholder="Write a reply…"
                    maxLength={2000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  {reply.error && (
                    <div className="notice error">
                      {(reply.error as Error).message}
                    </div>
                  )}
                  <button
                    className="btn"
                    style={{ marginTop: 8 }}
                    disabled={!text.trim() || reply.isPending}
                    onClick={send}
                  >
                    Send reply
                  </button>
                </>
              ) : (
                <p className="mut">Your role can read but not reply.</p>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
