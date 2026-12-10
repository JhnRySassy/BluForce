import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useBooking } from "@/hooks/useBooking";
import { ReceiptDocument } from "@/lib/receipt";
import { errorMessage } from "@/lib/api";
import { pesoWhole, shortDate, shortName } from "@/lib/format";
import { LogoMark } from "@/components/Logo";
import {
  Btn,
  ErrorNote,
  Lbl,
  Loading,
  Row,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { C } from "@/design/tokens";

/** I19 · Receipt (BF-Receipt) */
export default function Receipt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const b = useBooking(id);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!b.data) return <Loading />;
  const x = b.data;
  const r = new ReceiptDocument(x, profile?.fullName ?? null);
  const run = async (k: string, fn: () => Promise<void>) => {
    setBusy(k);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top
        title="Receipt"
        titleSize={26}
        sub={`#${r.number} · ${shortDate(x.createdAt)}`}
        fallback={`/done/${id}`}
      />
      <View
        style={{
          backgroundColor: C.white,
          borderWidth: 1,
          borderColor: C.line,
          borderRadius: 24,
          padding: 20,
          gap: 14,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <LogoMark size={32} />
          <T d s={20} w={700}>
            BLU
            <T d s={20} w={700} c={C.blue}>
              FORCE
            </T>
          </T>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Lbl>Billed to</Lbl>
            <T s={13} w={700}>
              {profile?.fullName}
            </T>
            <T s={13} mut>
              {x.address.line1}, {x.address.city}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <Lbl>Service by</Lbl>
            <T s={13} w={700}>
              {shortName(x.pro?.fullName) || "BLUFORCE Pro"}
            </T>
            <T s={13} mut>
              Verified pro
            </T>
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: C.muteBg }} />
        {r.lines.map((l, i) => (
          <Row key={i}>
            <T s={14} c={l.promo ? C.ok : undefined}>
              {l.label}
            </T>
            <T s={14} c={l.promo ? C.ok : undefined}>
              {l.cents < 0 ? "−" : ""}
              {pesoWhole(Math.abs(l.cents))}
            </T>
          </Row>
        ))}
        <View style={{ height: 1, backgroundColor: C.muteBg }} />
        <Row>
          <T s={14} w={800}>
            Total paid
          </T>
          <T s={14} w={800}>
            {pesoWhole(r.total)}
          </T>
        </Row>
        <Row>
          <T s={14}>Method</T>
          <T s={14}>{ReceiptDocument.methodLabel(x.paymentMethod)}</T>
        </Row>
        <T s={12} c={C.slate}>
          Prices include applicable taxes. Keep this receipt for your records.
        </T>
      </View>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn
          title="Download PDF"
          icon="download"
          loading={busy === "pdf"}
          onPress={() => run("pdf", () => r.downloadPdf())}
        />
        <Btn
          kind="line"
          title="Share receipt"
          icon="share"
          loading={busy === "share"}
          onPress={() => run("share", () => r.shareText())}
        />
        <Tap
          onPress={() =>
            router.push({ pathname: "/report/[id]", params: { id } })
          }
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <T s={14} w={800} c={C.blue}>
            Report a problem with this job
          </T>
        </Tap>
      </View>
    </Screen>
  );
}
