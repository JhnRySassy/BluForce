import { ThemeScope } from "@/providers/ThemeProvider";
import { BookingFlowProvider } from "@/booking/BookingFlow";
import ProProfile from "../(customer)/pro-profile/[id]";

/** P7b · "Preview as customer": the customer’s F · Pro profile, read-only (no Book bar). Expects ?id=…&preview=1. */
export default function Preview() {
  return (
    <ThemeScope mode="customer">
      <BookingFlowProvider><ProProfile /></BookingFlowProvider>
    </ThemeScope>
  );
}
