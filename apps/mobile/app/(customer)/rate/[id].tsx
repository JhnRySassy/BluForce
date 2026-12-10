import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useQueryClient } from "@tanstack/react-query";
import { useBooking } from "@/hooks/useBooking";
import { bookings } from "@/services";
import { errorMessage } from "@/lib/api";
import { firstName } from "@/lib/format";
import {
  Avatar,
  Btn,
  Chip,
  ErrorNote,
  In,
  Lbl,
  Row,
  Screen,
  T,
  Tap,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const WORDS = ["", "Poor", "Fair", "Good", "Great", "Excellent!"];
const TAGS = [
  "On time",
  "Very clean",
  "Explained well",
  "Polite",
  "Fair price",
  "Skilled",
];
const TIPS = [0, 5000, 10000, 20000];

/** H5 · Rate & tip (BF-Rate) */
export default function Rate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const b = useBooking(id);
  const [stars, setStars] = useState(5);
  const [tags, setTags] = useState<string[]>(["On time"]);
  const [comment, setComment] = useState("");
  const [tip, setTip] = useState(1);
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const name = b.data?.pro?.fullName;
  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const r = await bookings.review(id, {
        rating: stars,
        comment: comment.trim() || undefined,
        tipCents: TIPS[tip]!,
        tags,
        favorite: fav,
      });
      if (r.checkoutUrl)
        await WebBrowser.openAuthSessionAsync(
          r.checkoutUrl,
          "bluforce://payment",
        );
      await qc.invalidateQueries({ queryKey: ["booking", id] });
      router.replace("/");
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen bg={C.white}>
      <Row>
        <View />
        <T s={14} w={800} c={C.blue} onPress={() => router.replace("/")}>
          Skip
        </T>
      </Row>
      <View style={{ alignItems: "center", gap: 10 }}>
        <Avatar
          name={name}
          uri={b.data?.pro?.avatarUrl}
          size={88}
          radius={30}
          bg={C.infoBg}
          fs={30}
        />
        <T d s={28} lh={1.05} center>
          How was {firstName(name) || "your pro"}?
        </T>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Tap
              key={n}
              a11y={`${n} stars`}
              onPress={() => setStars(n)}
              style={{ padding: 2 }}
            >
              <Icon
                name="star"
                size={42}
                color={n <= stars ? C.star : C.starOff}
                fill={n <= stars ? C.star : C.starOff}
                width={0}
              />
            </Tap>
          ))}
        </View>
        <T w={700}>{WORDS[stars]}</T>
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          justifyContent: "center",
        }}
      >
        {TAGS.map((t) => (
          <Chip
            key={t}
            label={t}
            on={tags.includes(t)}
            onPress={() =>
              setTags((x) =>
                x.includes(t) ? x.filter((y) => y !== t) : [...x, t],
              )
            }
          />
        ))}
      </View>
      <In
        multiline
        value={comment}
        onChangeText={setComment}
        placeholder="Tell others about your experience (optional)"
        box={{ minHeight: 96 }}
        style={{ minHeight: 96 }}
      />
      <View style={{ gap: 10 }}>
        <Lbl>Add a tip · 100% goes to your pro</Lbl>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {TIPS.map((c, i) => (
            <Chip
              key={c}
              label={c ? `₱${c / 100}` : "None"}
              on={tip === i}
              onPress={() => setTip(i)}
              style={{ flex: 1, justifyContent: "center" }}
            />
          ))}
        </View>
      </View>
      {err && <ErrorNote message={err} />}
      <Btn
        title="Submit"
        style={{ marginTop: "auto" }}
        loading={busy}
        disabled={!b.data}
        onPress={submit}
      />
      <Tap
        role="checkbox"
        a11y="Save as a favorite"
        onPress={() => setFav(!fav)}
        style={{
          flexDirection: "row",
          gap: 6,
          justifyContent: "center",
          alignItems: "center",
          minHeight: 44,
        }}
      >
        <Icon
          name="heart"
          size={16}
          color={C.blue}
          fill={fav ? C.blue : "none"}
        />
        <T s={14} w={800} c={C.blue}>
          {fav ? "Saved" : "Save"} {firstName(name) || "your pro"} as a favorite
        </T>
      </Tap>
    </Screen>
  );
}
