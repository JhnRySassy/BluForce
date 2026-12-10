import { useEffect } from "react";
import { router } from "expo-router";
import { Loading } from "@/components/ui";

/** Landing for PayMongo's return deep links (bluforce://payment/success|cancel) when the browser hands off to the app. */
export default function PaymentReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/bookings");
  }, []);
  return <Loading />;
}
