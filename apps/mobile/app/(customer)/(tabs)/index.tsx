import { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { BookingDTO, CategoryDTO, Paged, ServiceDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { peso, BOOKING_STATUS_LABEL } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";
import { bookingTone } from "@/components/status";
import { Card, Chip, ErrorBox, Input, ListItem, Loading, Pill, Row, Screen, Section, Text } from "@/components/ui";
import { palette, space } from "@/theme";

/** C1 · Home: search, categories, active booking. */
export default function Home() {
  const { profile } = useAuth();
  const [q, setQ] = useState(""); const [cat, setCat] = useState<string | null>(null);
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get<CategoryDTO[]>("/catalog/categories"), staleTime: 300_000 });
  const search = useQuery({ queryKey: ["search", q], queryFn: () => api.get<ServiceDTO[]>("/catalog/search", { q }), enabled: q.trim().length >= 2 });
  const active = useQuery({ queryKey: ["bookings", "active"], queryFn: () => api.get<Paged<BookingDTO>>("/bookings", { scope: "active", page: 1, pageSize: 3 }) });
  if (cats.isLoading) return <Loading />;
  const selected = cats.data?.find((c) => c.id === cat) ?? cats.data?.[0];
  const services = q.trim().length >= 2 ? search.data ?? [] : selected?.services ?? [];
  return (
    <Screen refreshing={cats.isRefetching} onRefresh={() => { void cats.refetch(); void active.refetch(); }}>
      <Text variant="label">Hi {profile?.fullName?.split(" ")[0]}</Text>
      <Text variant="title">What needs fixing today?</Text>
      <Input placeholder="Search aircon cleaning, leaks, outlets…" value={q} onChangeText={setQ} returnKeyType="search" />
      {active.data?.items.map((b) => (
        <Card key={b.id} onPress={() => router.push(`/booking/${b.id}`)} style={{ backgroundColor: palette.navy, borderColor: palette.navy }}>
          <Row justify="space-between"><Text variant="label" color={palette.mutDark}>Active booking</Text><Pill tone={bookingTone(b.status)} label={BOOKING_STATUS_LABEL[b.status]} /></Row>
          <Text variant="h2" color={palette.white}>{b.service.name}</Text>
          <Text color={palette.mutDark}>{b.pro ? `${b.pro.fullName} · ` : ""}{b.code}</Text>
        </Card>
      ))}
      {cats.error && <ErrorBox message={errorMessage(cats.error)} onRetry={() => cats.refetch()} />}
      {q.trim().length < 2 && (
        <Row gap={2} style={{ flexWrap: "wrap" }}>{cats.data?.map((c) => <Chip key={c.id} label={c.name} selected={c.id === selected?.id} onPress={() => setCat(c.id)} />)}</Row>
      )}
      <Section title={q.trim().length >= 2 ? "Results" : selected?.name ?? "Services"}>
        <Card style={{ paddingVertical: space(1) }}>
          {services.length === 0 ? <Text muted style={{ padding: space(2) }}>{search.isFetching ? "Searching…" : "No services found."}</Text> : services.map((s, i) => (
            <View key={s.id} style={i > 0 ? { borderTopWidth: 1, borderColor: palette.line } : undefined}>
              <ListItem title={s.name} subtitle={s.basePriceCents != null ? `From ${peso(s.basePriceCents)} · ${s.estDuration}` : s.estDuration || "Price set by pro"} onPress={() => router.push(`/service/${s.id}`)} />
            </View>
          ))}
        </Card>
      </Section>
    </Screen>
  );
}
