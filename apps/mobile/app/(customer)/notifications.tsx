import { NotificationsView } from "@/screens/NotificationsView";

/** I5 · Notifications (BF-Notifications) */
export default function Notifications() {
  return (
    <NotificationsView
      filters={["All", "Bookings", "Payments", "Promos"]}
      fallback="/account"
    />
  );
}
