import { useLocalSearchParams, router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { deviceTrust } from "@/lib/deviceTrust";
import { maskEmail, maskPhone } from "@/lib/mask";
import { OtpView, otpErrorMessage } from "@/screens/OtpView";

/** A4 · OTP after A3 (new account): the code goes to the mobile number or the email typed there. */
export default function Otp() {
  const { phone = "", email = "" } = useLocalSearchParams<{
    phone?: string;
    email?: string;
  }>();
  const byEmail = !!email;
  return (
    <OtpView
      dest={byEmail ? maskEmail(email) : maskPhone(phone)}
      changeLabel="Change"
      onBack={() => router.back()}
      onVerify={async (token, remember) => {
        deviceTrust.begin(remember);
        const { error } = await supabase.auth.verifyOtp(
          byEmail
            ? { email, token, type: "email" }
            : { phone, token, type: "sms" },
        );
        if (error) {
          deviceTrust.cancel();
          return otpErrorMessage(error);
        }
        return null;
      }}
      onResend={async () => {
        const { error } = await supabase.auth.signInWithOtp(
          byEmail ? { email } : { phone },
        );
        return error ? error.message : null;
      }}
    />
  );
}
