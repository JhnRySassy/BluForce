import React, { useEffect, useRef, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useDefaultAddress } from "@/hooks/useHome";
import { useServices } from "@/hooks/useCatalog";
import { recentSearches } from "@/lib/recent";
import { catalog } from "@/services";
import { pesoWhole } from "@/lib/format";
import { Btn, Chip, Circle, Lbl, Row, Screen, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C, F, GROUPS, type GroupKey } from "@/design/tokens";

const CHIPS: [string, string][] = [
  ["Aircon not cooling", "aircon"],
  ["No power", "power"],
  ["Leaking faucet", "leak"],
  ["Clogged toilet", "clog"],
  ["Car won't start", "car"],
];
/** Everyday words (English + Filipino) mapped to catalog terms, like the design's keyword list. */
const SYNONYMS: Record<string, string> = {
  power: "electrical",
  outlet: "electrical",
  breaker: "electrical",
  kuryente: "electrical",
  leak: "leak",
  tulo: "leak",
  clog: "plumbing",
  barado: "plumbing",
  lababo: "plumbing",
  inidoro: "plumbing",
  car: "battery",
  sasakyan: "battery",
  motor: "motorcycle",
  ac: "aircon",
  "not cooling": "aircon",
  washer: "washing",
  ref: "refrigerator",
  linis: "cleaning",
};
const normalize = (q: string) => {
  const l = q.trim().toLowerCase();
  const hit = Object.keys(SYNONYMS).find((k) => l.includes(k));
  return hit ? SYNONYMS[hit]! : (l.split(/\s+/)[0] ?? l);
};

/** B2 · Smart search (BF-Search) */
export default function Search() {
  const { voice } = useLocalSearchParams<{ voice?: string }>();
  const [q, setQ] = useState("");
  const [listening, setListening] = useState(voice === "1");
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { at, address } = useDefaultAddress();
  const { custom } = useServices();
  const term = normalize(q);
  const res = useQuery({
    queryKey: ["search", term],
    queryFn: () => catalog.search(term),
    enabled: term.length >= 2,
  });
  const near = useQuery({
    queryKey: ["nearby", at?.lat, at?.lng],
    queryFn: () => catalog.nearby(at!),
    enabled: !!at,
  });
  const recent = useQuery({
    queryKey: ["recent-searches"],
    queryFn: () => recentSearches.list(),
  });
  useEffect(() => {
    const t = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(t);
  }, []);
  const items = res.data ?? [];
  const idle = term.length < 2;
  const open = async (id: string) => {
    await recentSearches.add(q || term);
    router.push(`/service/${id}`);
  };

  return (
    <Screen bg={C.white} pad={[20, 20, 20]}>
      <Row>
        <T d s={28}>
          Search
        </T>
        <Circle
          icon="close"
          iconSize={20}
          a11y="Close search"
          onPress={() => router.back()}
        />
      </Row>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 64,
          paddingLeft: 18,
          paddingRight: 8,
          borderRadius: 24,
          backgroundColor: C.chalk,
          borderWidth: 2,
          borderColor: C.night,
          shadowColor: "#E9FF9E",
          shadowOpacity: 1,
          shadowRadius: 0,
          shadowOffset: { width: 0, height: 0 },
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: -8,
            right: -8,
            top: -8,
            bottom: -8,
            borderRadius: 30,
            borderWidth: 6,
            borderColor: "#E9FF9E",
          }}
        />
        <Icon name="search" size={22} color={C.night} />
        <TextInput
          ref={input}
          value={q}
          onChangeText={setQ}
          placeholder={
            listening
              ? "Listening… tap the mic on your keyboard"
              : "Describe the problem or a service"
          }
          placeholderTextColor={C.faint}
          accessibilityLabel="Describe the problem or a service"
          returnKeyType="search"
          onSubmitEditing={() => items[0] && open(items[0].id)}
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: F.r700,
            fontSize: 18,
            color: C.night,
          }}
        />
        {q.length > 0 && (
          <Tap
            a11y="Clear"
            onPress={() => setQ("")}
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              backgroundColor: C.starOff,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="close" size={14} color={C.night} />
          </Tap>
        )}
        <Tap
          a11y={listening ? "Listening… tap to stop" : "Search by voice"}
          onPress={() => {
            setListening((l) => !l);
            input.current?.focus();
          }}
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            backgroundColor: listening ? C.stop : C.night,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="mic" size={22} color={C.volt} />
        </Tap>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20, flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
      >
        {CHIPS.map(([t, k]) => (
          <Chip
            key={t}
            label={t}
            onPress={() => setQ(k === "power" ? "No power" : t)}
          />
        ))}
      </ScrollView>

      {!idle && items.length > 0 && (
        <View style={{ gap: 4 }}>
          <Lbl>{`${items.length} result${items.length === 1 ? "" : "s"}`}</Lbl>
          {items.slice(0, 5).map((r) => {
            const g =
              GROUPS[(r.group ?? "carpentry") as GroupKey] ?? GROUPS.carpentry;
            return (
              <Tap
                key={r.id}
                a11y={r.name}
                onPress={() => open(r.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  borderRadius: 18,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    backgroundColor: C.infoBg,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="tool" size={22} color={C.blue} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T s={15} w={700}>
                    {r.name}
                  </T>
                  <T s={12} mut>
                    {g.name}
                    {r.estDuration ? ` · ${r.estDuration}` : ""} ·{" "}
                    {r.basePriceCents
                      ? `from ${pesoWhole(r.basePriceCents)}`
                      : "price set by pro"}
                  </T>
                </View>
                <Icon name="next" size={18} color={C.night} />
              </Tap>
            );
          })}
        </View>
      )}
      {!idle && items.length > 0 && near.data && (
        <Tap
          onPress={() => open(items[0]!.id)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderRadius: 20,
            backgroundColor: C.night,
          }}
        >
          <Icon name="users" size={22} color={C.volt} />
          <T s={14} w={700} c={C.white} flex>
            {near.data.count} verified pro{near.data.count === 1 ? "" : "s"}{" "}
            available near {near.data.area ?? address?.city ?? "you"}
          </T>
          <Icon name="next" size={18} color={C.white} />
        </Tap>
      )}
      {!idle && !res.isFetching && items.length === 0 && (
        <View
          style={{
            alignItems: "center",
            gap: 10,
            paddingVertical: 30,
            paddingHorizontal: 10,
          }}
        >
          <T d s={22} center>
            No match yet
          </T>
          <T s={14} lh={1.5} mut center>
            Try simpler words like "leak" or "no power", or request a custom
            job.
          </T>
          {custom && (
            <Btn
              kind="line"
              title="Request a custom job"
              onPress={() => router.push(`/service/${custom.id}`)}
            />
          )}
        </View>
      )}
      {idle && (recent.data?.length ?? 0) > 0 && (
        <View style={{ gap: 6 }}>
          <Lbl>Recent</Lbl>
          {recent.data!.map((r) => (
            <Tap
              key={r}
              a11y={r}
              onPress={() => setQ(r)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 12,
                borderRadius: 18,
              }}
            >
              <Icon name="clock" size={20} color={C.night} />
              <T w={700} flex>
                {r}
              </T>
            </Tap>
          ))}
        </View>
      )}
      <T s={12} mut center style={{ marginTop: "auto" }}>
        Tip: describe the problem in English or Filipino, e.g. "barado ang
        lababo".
      </T>
    </Screen>
  );
}
