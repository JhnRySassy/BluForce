import { Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import {
  AuthError,
  Forbidden,
  MfaEnroll,
  MfaVerify,
  ResetPassword,
  SignIn,
} from "./auth/AuthScreens";
import { Layout } from "./components/Layout";
import { OverviewPage } from "./pages/Overview";
import { BookingsPage, BookingDetailPage } from "./pages/Bookings";
import { DisputesPage } from "./pages/Disputes";
import { VerificationPage } from "./pages/Verification";
import { ProsPage, CustomersPage } from "./pages/People";
import { PaymentsPage } from "./pages/Payments";
import { ServicesPage } from "./pages/Services";
import { PromosPage } from "./pages/Promos";
import { ReviewsPage } from "./pages/Reviews";
import { SupportPage } from "./pages/Support";
import { SettingsPage } from "./pages/Settings";

export function App() {
  const { stage } = useAuth();
  const { pathname } = useLocation();
  if (
    pathname === "/auth/reset" &&
    stage !== "loading" &&
    stage !== "signed_out"
  )
    return <ResetPassword />;
  switch (stage) {
    case "loading":
      return <div className="center mut">Loading…</div>;
    case "signed_out":
      return <SignIn />;
    case "mfa_enroll":
      return <MfaEnroll />;
    case "mfa_verify":
      return <MfaVerify />;
    case "forbidden":
      return <Forbidden />;
    case "error":
      return <AuthError />;
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="bookings/:id" element={<BookingDetailPage />} />
        <Route path="disputes" element={<DisputesPage />} />
        <Route path="verification" element={<VerificationPage />} />
        <Route path="pros" element={<ProsPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="promos" element={<PromosPage />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<p className="mut">Page not found.</p>} />
      </Route>
    </Routes>
  );
}
