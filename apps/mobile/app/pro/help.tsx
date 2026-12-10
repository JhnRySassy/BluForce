import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { Btn, Card, Lbl, Screen, T, Top } from "@/design/kit";
import { Ln } from "@/design/pro";
import { C } from "@/design/tokens";

const FAQ = [
  ["When do I get paid?", "Earnings are added after the customer confirms the receipt. You can cash out any time from Earnings."],
  ["How much does BLUFORCE take?", "15% of the job price. Service fees and promos don’t change what you earn."],
  ["What if a customer isn’t home?", "Message or call first. Then report it from the job and we’ll handle the rest."],
  ["How do ratings work?", "Customers rate you after each job. Being on time and keeping prices fair helps most."],
] as const;

/** P7j · Help center (BF-T-Help) */
export default function ProHelp() {
  const { profile } = useAuth();
  const [open, setOpen] = useState<number | null>(null);
  const working = profile?.proStatus === "approved" || profile?.proStatus === "suspended";
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Help center" titleSize={26} fallback={working ? "/pro/me" : "/pro/verify"} />
      <Card style={{ padding: 18, gap: 12 }}>
        <Lbl>Talk to us</Lbl>
        <T d s={24} lh={1.1}>Real people, 24/7.</T>
        <Btn kind="volt" title="Start chat" icon="inbox" onPress={() => router.push("/pro/support")} />
      </Card>
      <Lbl>Common questions</Lbl>
      {FAQ.map(([q, a], i) => (
        <Card key={q} onPress={() => setOpen(open === i ? null : i)} a11y={q} style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          <View style={{ minHeight: 56, justifyContent: "center" }}><T s={14} w={800}>{q}</T></View>
          {open === i && <T s={14} lh={1.55} c={C.pm} style={{ marginBottom: 14 }}>{a}</T>}
        </Card>
      ))}
      {working && (
        <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          <Ln icon="flag" title="Report a problem" onPress={() => router.push("/pro/jobs")} last />
        </Card>
      )}
    </Screen>
  );
}
