import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { dt } from "../lib/format";
import type { PageOf, Review } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Chips,
  PageHead,
  Pager,
  Pill,
  State,
  useAction,
} from "../components/ui";
import { useConfirm } from "../components/feedback";

type S = "flagged" | "published" | "hidden";
export function ReviewsPage() {
  const { can } = useAuth();
  const [status, setStatus] = useState<S>("flagged");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["reviews", status, page],
    queryFn: () =>
      api.get<PageOf<Review>>("/admin/reviews", { status, page, pageSize: 25 }),
  });
  const moderate = useAction(
    (v: { id: string; action: "keep" | "hide" }) =>
      api.post(`/admin/reviews/${v.id}/moderate`, { action: v.action }),
    [["reviews"]],
    (v) => (v.action === "hide" ? "Review hidden" : "Review published"),
  );
  const confirm = useConfirm();
  return (
    <>
      <PageHead
        label="W10 · Reviews"
        title="Reviews"
        actions={
          <Chips
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { value: "flagged", label: "Flagged" },
              { value: "published", label: "Published" },
              { value: "hidden", label: "Hidden" },
            ]}
          />
        }
      />
      <div className="card">
        <State
          loading={q.isLoading}
          error={q.error}
          empty={!q.data?.items.length}
        >
          <table>
            <thead>
              <tr>
                <th>Rating</th>
                <th>Review</th>
                <th>Direction</th>
                <th>Booking</th>
                <th>Date</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data?.items.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 800 }}>
                    {"★".repeat(r.rating)}
                    <span className="mut">{"★".repeat(5 - r.rating)}</span>
                  </td>
                  <td style={{ maxWidth: 420 }}>
                    {r.comment ?? <span className="mut">No comment</span>}
                    {r.flagReason && (
                      <div>
                        <Pill value="flagged" label={r.flagReason} />
                      </div>
                    )}
                  </td>
                  <td>
                    {r.direction === "customer_to_pro"
                      ? "Customer → Pro"
                      : "Pro → Customer"}
                  </td>
                  <td>
                    <Link to={`/bookings/${r.bookingId}`}>Open</Link>
                  </td>
                  <td>{dt(r.createdAt)}</td>
                  <td>
                    {can("reviews.moderate") && (
                      <div className="row">
                        {r.status !== "published" && (
                          <button
                            className="btn line"
                            onClick={() =>
                              moderate.mutate({ id: r.id, action: "keep" })
                            }
                          >
                            Publish
                          </button>
                        )}
                        {r.status !== "hidden" && (
                          <button
                            className="btn danger"
                            onClick={async () => {
                              if (
                                await confirm({
                                  title: "Hide this review?",
                                  message:
                                    "It will no longer be visible to customers or count toward the pro’s rating.",
                                  confirmLabel: "Hide review",
                                  danger: true,
                                })
                              )
                                moderate.mutate({ id: r.id, action: "hide" });
                            }}
                          >
                            Hide
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {q.data && (
            <Pager
              page={page}
              pageSize={25}
              total={q.data.total}
              onPage={setPage}
            />
          )}
        </State>
      </div>
    </>
  );
}
