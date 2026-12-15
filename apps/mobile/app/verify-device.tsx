import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";
import { deviceTrust } from "@/lib/deviceTrust";
import { maskEmail, maskPhone } from "@/lib/mask";
import { OtpView, otpErrorMessage } from "@/screens/OtpView";

/**
 * A4 · OTP on a new device (after A3c Log in). The code goes to the account's verified mobile number
 * (even if the user logged in with email); accounts without a number get it by email.
 */
export default function VerifyDevice() {
  const { session, signOut } = useAuth();
  const phone = session?.user.phone ? `+${session.user.phone.replace(/^\+/, "")}` : "";
  const email = session?.user.email ?? "";
  const byPhone = !!phone;
  const send = () =>
    supabase.auth.signInWithOtp(
      byPhone
        ? { phone, options: { shouldCreateUser: false } }
        : { email, options: { shouldCreateUser: false } },
    );
  return (
    <OtpView
      dest={byPhone ? maskPhone(phone) : maskEmail(email)}
      changeLabel="Use a different account"
      onBack={() => void signOut()}
      onVerify={async (token, remember) => {
        deviceTrust.begin(remember);
        const { error } = await supabase.auth.verifyOtp(
          byPhone
            ? { phone, token, type: "sms" }
            : { email, token, type: "email" },
        );
        if (error) {
          deviceTrust.cancel();
          return otpErrorMessage(error);
        }
        return null;
      }}
      onResend={async () => {
        const { error } = await send();
        return error ? error.message : null;
      }}
    />
  );
}
