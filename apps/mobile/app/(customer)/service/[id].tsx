import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { catalog } from "@/services";
import { useBookingFlow } from "@/booking/BookingFlow";
import { useRules } from "@/hooks/useCatalog";
import { ago, pesoWhole } from "@/lib/format";
import {
  Btn,
  Card,
  Chip,
  Circle,
  ErrorNote,
  Footer,
  Lbl,
  Loading,
  Row,
  Screen,
  T,
  Tap,
  goBack,
} from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C, GROUPS, type GroupKey } from "@/design/tokens";

/** D · Service details (BF-Service) */
export default function ServiceDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const s = useQuery({
    queryKey: ["service", id],
    queryFn: () => catalog.service(id),
  });
  const rules = useRules();
  const { draft, update } = useBookingFlow();
  const [openFaq, setOpenFaq] = useState(0);
  useEffect(() => {
    if (s.data) update((d) => d.forService(s.data.id, s.data.name));
  }, [s.data?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (s.isLoading) return <Loading />;
  if (s.error || !s.data)
    return (
      <Screen>
        <ErrorNote
          message="Couldn’t load this service."
          onRetry={() => s.refetch()}
        />
      </Screen>
    );
  const svc = s.data;
  const g = GROUPS[(svc.group ?? "carpentry") as GroupKey] ?? GROUPS.carpentry;
  const unit = svc.priceUnit === "unit";
  const units = draft.serviceId === svc.id ? draft.quantity : 1;
  const variant =
    draft.serviceId === svc.id
      ? (draft.variant ?? svc.variants?.[0] ?? null)
      : null;
  const fee = rules.data ? pesoWhole(rules.data.lateCancelFeeCents) : "a";
  const included = svc.inclusions.length
    ? svc.inclusions
    : [
        "Diagnosis and the work described",
        "Clean-up after the job",
        "Before/after photos",
      ];
  const faqs = [
    {
      q: "Do I need to be home?",
      a: "Yes, or someone 18+ who can let the pro in and approve any extra parts.",
    },
    {
      q: "What if I need to cancel?",
      a: `Free until a pro accepts. After that, a ${fee} fee may apply.`,
    },
  ];
  return (
    <Screen
      pad={[0, 0, 120]}
      edges={["left", "right"]}
      footer={
        <Footer style={{ flexDirection: "row", alignItems: "center" }}>
          <View>
            <T s={12} mut>
              {unit ? `${units} unit${units === 1 ? "" : "s"} · from` : "from"}
            </T>
            <T d s={24}>
              {svc.basePriceCents
                ? pesoWhole(svc.basePriceCents * (unit ? units : 1))
                : "Quote"}
            </T>
          </View>
          <Btn
            title="Choose a pro"
            style={{ flex: 1 }}
            onPress={() => router.push(`/pros/${svc.id}`)}
          />
        </Footer>
      }
    >
      <View
        style={{
          height: 300 + insets.top,
          backgroundColor: C.blue,
          overflow: "hidden",
          paddingTop: 20 + insets.top,
          paddingHorizontal: 20,
        }}
      >
        <View
          style={{
            position: "absolute",
            right: 30,
            top: 70 + insets.top,
            width: 170,
            height: 170,
            borderRadius: 48,
            backgroundColor: "rgba(255,255,255,.14)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={g.icon as IconName} size={96} color={C.white} />
        </View>
        <Row>
          <Circle onPress={() => goBack("/categories")} />
          <Circle
            icon="heart"
            iconSize={20}
            a11y="Save service"
            onPress={() => router.push("/favorites")}
          />
        </Row>
      </View>
      <View
        style={{
          marginTop: -36,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          backgroundColor: C.chalk,
          paddingTop: 24,
          paddingHorizontal: 20,
          gap: 20,
        }}
      >
        <View style={{ gap: 8 }}>
          <Lbl>{g.name}</Lbl>
          <T d s={34} lh={1.02}>
            {svc.name}
          </T>
          <T s={14} w={700}>
            ★ {svc.ratingCount ? svc.ratingAvg.toFixed(1) : "New"}{" "}
            <T s={14} mut>
              ({svc.bookings.toLocaleString()} bookings)
            </T>
            {svc.estDuration ? ` · ${svc.estDuration}` : ""}
          </T>
        </View>
        {svc.variants?.length || unit ? (
          <Card style={{ padding: 18, gap: 14 }}>
            {!!svc.variants?.length && (
              <>
                <Lbl>{`${g.name} type`}</Lbl>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {svc.variants.map((v) => (
                    <Chip
                      key={v}
                      label={v}
                      on={v === variant}
                      onPress={() => update((d) => d.setVariant(v))}
                    />
                  ))}
                </View>
              </>
            )}
            {unit && (
              <Row>
                <View>
                  <T w={700}>How many units?</T>
                  <T s={12} mut>
                    Price updates on the next step
                  </T>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <Circle
                    icon="minus"
                    iconSize={18}
                    a11y="Fewer units"
                    onPress={() => update((d) => d.setQuantity(units - 1))}
                  />
                  <T d s={22} w={700} center style={{ minWidth: 20 }}>
                    {units}
                  </T>
                  <Circle
                    icon="plus"
                    iconSize={18}
                    a11y="More units"
                    bg={C.night}
                    fg={C.volt}
                    border={C.night}
                    onPress={() => update((d) => d.setQuantity(units + 1))}
                  />
                </View>
              </Row>
            )}
          </Card>
        ) : null}
        <View style={{ gap: 10 }}>
          <T d s={20}>
            What's included
          </T>
          {included.map((i) => (
            <View key={i} style={{ flexDirection: "row", gap: 10 }}>
              <Icon name="check" size={20} color={C.go} />
              <T s={14} flex>
                {i}
              </T>
            </View>
          ))}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Icon name="close" size={20} color={C.slate} />
            <T s={14} mut flex>
              Parts & materials (quoted on site, you approve first)
            </T>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(
            [
              ["shield", "Verified pros"],
              ["bill", "Pay after job"],
              ["check", "30-day warranty"],
            ] as [IconName, string][]
          ).map(([ic, t]) => (
            <Card key={t} style={{ flex: 1, padding: 14, gap: 6 }}>
              <Icon name={ic} size={22} color={C.blue} />
              <T s={12} w={700}>
                {t}
              </T>
            </Card>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <T d s={20}>
            FAQ
          </T>
          {faqs.map((f, i) => (
            <Card
              key={f.q}
              style={{ padding: 16 }}
              onPress={() => setOpenFaq(openFaq === i ? -1 : i)}
              a11y={f.q}
            >
              <T w={800}>{f.q}</T>
              {openFaq === i && (
                <T s={14} lh={1.55} mut style={{ marginTop: 10 }}>
                  {f.a}
                </T>
              )}
            </Card>
          ))}
        </View>
        {svc.review && (
          <Card style={{ padding: 16, gap: 8 }}>
            <T s={13} w={800}>
              {"★".repeat(svc.review.rating)} "{svc.review.comment}"
            </T>
            <T s={12} mut>
              {svc.review.authorName}
              {svc.review.city ? ` · ${svc.review.city}` : ""} ·{" "}
              {ago(svc.review.createdAt)}
            </T>
          </Card>
        )}
        {svc.description ? (
          <Tap onPress={() => undefined}>
            <T s={13} lh={1.5} mut>
              {svc.description}
            </T>
          </Tap>
        ) : null}
      </View>
    </Screen>
  );
}
