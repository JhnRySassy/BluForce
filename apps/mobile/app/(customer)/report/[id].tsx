import { useState } from "react";
import { Image, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useBooking } from "@/hooks/useBooking";
import { bookings, photos } from "@/services";
import type { PickedImage } from "@/lib/uploads";
import { errorMessage } from "@/lib/api";
import { shortDate, shortName } from "@/lib/format";
import {
  Btn,
  Card,
  Chip,
  ErrorNote,
  Field,
  In,
  Lbl,
  Note,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";
import type { ReportType } from "@/services/BookingService";

const ISSUES = [
  "Pro was late",
  "Pro didn’t show",
  "Price changed",
  "Poor work",
  "Damage",
  "Safety concern",
  "Something else",
];

/** I15 · Report a problem (BF-Report). `type`: customer_report (default), dispute (from H4) or safety (from H7). */
export default function Report() {
  const { id, type } = useLocalSearchParams<{
    id: string;
    type?: ReportType;
  }>();
  const b = useBooking(id);
  const [issue, setIssue] = useState(type === "safety" ? 5 : 0);
  const [details, setDetails] = useState("");
  const [pics, setPics] = useState<PickedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  async function send() {
    setBusy(true);
    setErr(null);
    try {
      const paths: string[] = [];
      for (const p of pics)
        paths.push(
          await photos.upload("job-photos", p, (n) =>
            bookings.photoUploadUrl(n),
          ),
        );
      const t: ReportType =
        ISSUES[issue] === "Safety concern"
          ? "safety"
          : (type ?? "customer_report");
      await bookings.report(id, {
        type: t,
        reason: ISSUES[issue]!,
        details: details.trim(),
        photoPaths: paths,
      });
      setSent(true);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const x = b.data;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Report a problem" titleSize={26} fallback="/help" />
      {x && (
        <Card
          onPress={() => router.push(`/booking/${id}`)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 14,
            paddingHorizontal: 16,
            minHeight: 72,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: C.infoBg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="tool" size={22} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Lbl>About booking</Lbl>
            <T w={700}>
              {x.service.name}
              {x.quantity > 1 ? ` × ${x.quantity}` : ""}
            </T>
            <T s={12} mut>
              {shortDate(x.scheduledAt ?? x.createdAt)}
              {x.pro ? ` · ${shortName(x.pro.fullName)}` : ""}
            </T>
          </View>
          <Icon name="next" size={18} color={C.night} />
        </Card>
      )}
      <Lbl>What went wrong?</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {ISSUES.map((n, i) => (
          <Chip
            key={n}
            label={n}
            on={issue === i}
            onPress={() => setIssue(i)}
          />
        ))}
      </View>
      <Field label="Tell us what happened">
        <In
          multiline
          value={details}
          onChangeText={setDetails}
          placeholder="Share as much as you can: what you expected and what happened."
          box={{ minHeight: 140 }}
          style={{ minHeight: 140 }}
        />
      </Field>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {pics.map((p) => (
          <Image
            key={p.uri}
            source={{ uri: p.uri }}
            style={{ width: 64, height: 64, borderRadius: 14 }}
            accessibilityLabel="Attached photo"
          />
        ))}
      </View>
      <Tap
        a11y="Add photos"
        onPress={async () => {
          const p = await photos.choose().catch(() => null);
          if (p) setPics((x) => [...x, p].slice(0, 6));
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          minHeight: 64,
          borderRadius: 24,
          borderWidth: 1.5,
          borderStyle: "dashed",
          borderColor: C.toggleOff,
          backgroundColor: C.white,
        }}
      >
        <Icon name="camera2" size={22} color={C.blue} />
        <T s={14} w={800} c={C.blue}>
          Add photos (optional)
        </T>
      </Tap>
      {sent && (
        <Note tone="ok" icon="check">
          Report sent. We’ll follow up in your Inbox.
        </Note>
      )}
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        {sent ? (
          <Btn title="Done" onPress={() => router.back()} />
        ) : (
          <Btn
            title="Send report"
            loading={busy}
            disabled={details.trim().length < 5}
            onPress={send}
          />
        )}
        <T s={12} lh={1.5} c={C.slate} center>
          We’ll follow up in your Inbox. For an emergency, call local emergency
          services first.
        </T>
      </View>
    </Screen>
  );
}
