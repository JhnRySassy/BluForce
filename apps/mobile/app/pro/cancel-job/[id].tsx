import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { firstName, shortDate } from "@/lib/format";
import { Btn, Card, ErrorNote, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const REASONS = ["I’m not well", "Tool or vehicle problem", "Schedule clash", "Can’t reach the customer", "Something else"];

/** P4f · Cancel this job (BF-T-CancelJob) */
export default function CancelJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: b } = useProJob(id);
  const [reason, setReason] = useState(REASONS[0]!);
  const cancel = useMutation({
    mutationFn: () => pro.cancel(id, reason),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["pro-jobs"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); router.dismissTo("/pro/jobs"); },
  });
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Cancel this job" titleSize={26} sub={b ? `${b.service.name}${b.scheduledAt ? ` · ${shortDate(b.scheduledAt)}` : ""}` : ""} fallback="/pro/jobs" />
      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", padding: 16, borderRadius: 22, backgroundColor: "#3A2E00" }}>
        <Icon name="alert" size={22} color="#FFD27A" />
        <T s={14} lh={1.5} c="#FFD27A" flex>Cancel as early as you can so we can find {firstName(b?.customer.fullName) || "the customer"} another pro quickly. Late cancellations can affect your standing.</T>
      </View>
      <Lbl>Why are you cancelling?</Lbl>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {REASONS.map((r, i) => {
          const on = reason === r;
          return (
            <Tap key={r} role="radio" a11y={r} onPress={() => setReason(r)} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderBottomWidth: i < REASONS.length - 1 ? 1 : 0, borderBottomColor: C.p2 }}>
              <View style={{ width: 24, height: 24, borderRadius: 99, borderWidth: 2, borderColor: on ? C.volt : "#3A4670", backgroundColor: on ? C.volt : "transparent" }} />
              <T s={15} w={700}>{r}</T>
            </Tap>
          );
        })}
      </Card>
      {cancel.error && <ErrorNote message={errorMessage(cancel.error)} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="red" title="Cancel job" loading={cancel.isPending} onPress={() => cancel.mutate()} />
        <Btn kind="pline" title="Keep job" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
