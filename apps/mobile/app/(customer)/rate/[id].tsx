import { useState } from "react";
import { Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { Button, Chip, ErrorBox, Header, Input, Row, Screen, Text } from "@/components/ui";
import { palette } from "@/theme";

const TIPS = [0, 2000, 5000, 10000];

/** C11 · Rate & tip */
export default function Rate() {
  const { id } = useLocalSearchParams<{ id: string }>(); const qc = useQueryClient();
  const [rating, setRating] = useState(0); const [comment, setComment] = useState(""); const [tip, setTip] = useState(0);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function submit() {
    setBusy(true); setErr(null);
    try {
      const r = await api.post<{ checkoutUrl?: string | null }>(`/bookings/${id}/review`, { rating, comment: comment.trim() || undefined, tipCents: tip });
      if (r?.checkoutUrl) await WebBrowser.openAuthSessionAsync(r.checkoutUrl, "bluforce://payment");
      void qc.invalidateQueries({ queryKey: ["booking", id] });
      router.replace("/bookings");
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen footer={<Button title="Submit" loading={busy} disabled={!rating} onPress={submit} />}>
      <Header onBack={router.back} right={<Button kind="ghost" title="Skip" onPress={() => router.replace("/bookings")} style={{ minHeight: 40 }} />} />
      <Text variant="title">How did it go?</Text>
      <Row gap={2} style={{ justifyContent: "center" }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} star${n > 1 ? "s" : ""}`} onPress={() => setRating(n)} hitSlop={6}>
            <Text style={{ fontSize: 44, color: n <= rating ? palette.navy : palette.line }}>★</Text>
          </Pressable>
        ))}
      </Row>
      <Input label="Tell others about it (optional)" multiline value={comment} onChangeText={setComment} maxLength={1000} />
      <Text variant="label">Add a tip — 100% goes to your pro</Text>
      <Row gap={2} style={{ flexWrap: "wrap" }}>{TIPS.map((t) => <Chip key={t} label={t ? `₱${t / 100}` : "No tip"} selected={tip === t} onPress={() => setTip(t)} />)}</Row>
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
