import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { Button, Chip, ErrorBox, Header, Input, Notice, Row, Screen, Text } from "@/components/ui";

const REASONS = ["Job not finished", "Poor quality", "Damage to property", "Charged wrong amount", "Pro was rude", "Safety concern"];

/** C12 · Report a problem — opens a case and holds the payment. */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>(); const qc = useQueryClient();
  const [reason, setReason] = useState(""); const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function submit() {
    setBusy(true); setErr(null);
    try {
      await api.post(`/bookings/${id}/reports`, { type: reason === "Safety concern" ? "safety" : "dispute", reason, details: details.trim() });
      void qc.invalidateQueries({ queryKey: ["booking", id] });
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen footer={<Button title="Send report" loading={busy} disabled={!reason || details.trim().length < 5} onPress={submit} />}>
      <Header title="Report a problem" onBack={router.back} />
      <Text variant="title">What went wrong?</Text>
      <Row gap={2} style={{ flexWrap: "wrap" }}>{REASONS.map((r) => <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />)}</Row>
      <Input label="Details" multiline value={details} onChangeText={setDetails} maxLength={2000} placeholder="What happened? Include anything that helps us decide fairly." />
      <Notice>We’ll hold the payment while our team reviews this, usually within 24 hours.</Notice>
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
