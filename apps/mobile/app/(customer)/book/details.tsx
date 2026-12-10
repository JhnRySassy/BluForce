import { Image, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { catalog, photos } from "@/services";
import { useBookingFlow } from "@/booking/BookingFlow";
import { errorMessage } from "@/lib/api";
import { shortName } from "@/lib/format";
import {
  Btn,
  Chip,
  H,
  In,
  Lbl,
  Row,
  Screen,
  Steps,
  T,
  Tap,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";
import { Alert } from "react-native";
import { useEffect } from "react";
import { useCallback } from "react";

/** Issue chips per service group (G1). */
const ISSUES: Record<string, string[]> = {
  aircon: [
    "Not cooling",
    "Water leaking",
    "Bad smell",
    "Noisy",
    "Won't turn on",
    "Regular cleaning",
  ],
  electrical: [
    "No power",
    "Breaker trips",
    "Sparking outlet",
    "Flickering lights",
    "New install",
    "Other",
  ],
  plumbing: [
    "Leaking",
    "Clogged",
    "Low pressure",
    "No hot water",
    "New fixture",
    "Other",
  ],
  appliance: [
    "Won't turn on",
    "Not spinning",
    "Not cooling",
    "Noisy",
    "Leaking",
    "Error code",
  ],
  auto: [
    "Won't start",
    "Due for PMS",
    "Flat tire",
    "Brakes",
    "Battery",
    "Warning light",
  ],
  cleaning: [
    "Whole home",
    "Kitchen",
    "Bathroom",
    "Sofa / mattress",
    "Move-in / out",
    "Other",
  ],
  carpentry: [
    "Repair",
    "Assembly",
    "Painting",
    "Install",
    "Custom work",
    "Other",
  ],
};

/** G1 · Describe the job (BF-JobDetails) */
export default function JobDetails() {
  const { draft, update } = useBookingFlow();
  const svc = useQuery({
    queryKey: ["service", draft.serviceId],
    queryFn: () => catalog.service(draft.serviceId!),
    enabled: !!draft.serviceId,
  });
  const issues = ISSUES[svc.data?.group ?? "carpentry"] ?? ISSUES.carpentry!;
  async function addPhoto() {
    try {
      const p = await photos.choose();
      if (p) update((d) => d.addPhoto(p));
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }
  useFocusEffect(
    useCallback(() => {
      if (!draft.serviceId) {
        router.replace("/categories");
      }
    }, [draft.serviceId]),
  );

  if (!draft.serviceId) {
    return null;
  }
  return (
    <Screen>
      <Steps step={1} fallback={`/pros/${draft.serviceId}`} />
      <H s={32}>What's going on?</H>
      <View style={{ gap: 10 }}>
        <Lbl>Pick all that apply</Lbl>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {issues.map((n) => (
            <Chip
              key={n}
              label={n}
              on={draft.issues.includes(n)}
              onPress={() => update((d) => d.toggleIssue(n))}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Row>
          <Lbl>Details for your pro</Lbl>
          <T s={12} mut>
            {draft.note.length} / 300
          </T>
        </Row>
        <In
          multiline
          value={draft.note}
          onChangeText={(v) => update((d) => d.setNote(v))}
          placeholder="e.g. Bedroom unit drips water and smells musty."
          maxLength={300}
        />
      </View>
      <View style={{ gap: 10 }}>
        <Lbl>Photos · optional, helps with quotes</Lbl>
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          {draft.photos.map((p, i) => (
            <View
              key={p.uri}
              style={{
                width: 92,
                height: 92,
                borderRadius: 20,
                overflow: "hidden",
                backgroundColor: "#DCE3F5",
              }}
            >
              <Image
                source={{ uri: p.uri }}
                style={{ width: 92, height: 92 }}
                accessibilityLabel={`Photo ${i + 1}`}
              />
              <Tap
                a11y="Remove photo"
                onPress={() => update((d) => d.removePhoto(i))}
                style={{
                  position: "absolute",
                  top: 6,
                  right: 6,
                  width: 24,
                  height: 24,
                  borderRadius: 999,
                  backgroundColor: C.night,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="close" size={12} color={C.white} />
              </Tap>
            </View>
          ))}
          {draft.photos.length < 6 && (
            <Tap
              a11y="Add photo"
              onPress={addPhoto}
              style={{
                width: 92,
                height: 92,
                borderRadius: 20,
                borderWidth: 2,
                borderStyle: "dashed",
                borderColor: C.dash,
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
              }}
            >
              <Icon name="camera" size={22} color={C.slate} />
              <T s={11} w={700} c={C.slate}>
                Add
              </T>
            </Tap>
          )}
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: 10,
          padding: 14,
          borderRadius: 18,
          backgroundColor: C.infoBg,
        }}
      >
        <Icon name="help" size={20} color={C.info} />
        <T s={13} lh={1.5} c={C.info} flex>
          {draft.proId ? (
            <>
              Selected pro:{" "}
              <T s={13} w={700} c={C.info}>
                {shortName(draft.proName)}
              </T>{" "}
              ·{" "}
            </>
          ) : (
            <>We’ll auto-match the fastest top-rated pro · </>
          )}
          <T
            s={13}
            w={800}
            c={C.blue}
            onPress={() => router.push(`/pros/${draft.serviceId}`)}
          >
            Change
          </T>
        </T>
      </View>
      <Btn
        title="Continue"
        style={{ marginTop: "auto" }}
        disabled={!draft.detailsReady}
        onPress={() => router.push("/book/schedule")}
      />
    </Screen>
  );
}
