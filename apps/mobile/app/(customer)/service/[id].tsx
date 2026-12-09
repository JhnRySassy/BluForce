import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { ProCardDTO, ServiceDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { peso } from "@/lib/format";
import { Button, Card, Empty, ErrorBox, Header, Loading, Pill, Row, Screen, Section, Text } from "@/components/ui";
import { space } from "@/theme";

/** C2 · Service detail with nearby pros (optional pick). */
export default function ServiceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useQuery({ queryKey: ["service", id], queryFn: () => api.get<ServiceDTO>(`/catalog/services/${id}`) });
  const pros = useQuery({ queryKey: ["service-pros", id], queryFn: () => api.get<ProCardDTO[]>(`/catalog/services/${id}/pros`) });
  if (s.isLoading) return <Loading />;
  if (s.error || !s.data) return <Screen><Header onBack={router.back} /><ErrorBox message={errorMessage(s.error)} onRetry={() => s.refetch()} /></Screen>;
  const svc = s.data;
  return (
    <Screen footer={<Button title="Book now — fastest available pro" onPress={() => router.push(`/book/${svc.id}`)} />}>
      <Header onBack={router.back} />
      <Text variant="title">{svc.name}</Text>
      <Row><Text variant="h2">{svc.basePriceCents != null ? `From ${peso(svc.basePriceCents)}` : "Price set by pro"}</Text>{svc.estDuration ? <Text muted>· {svc.estDuration}</Text> : null}</Row>
      {svc.description ? <Text muted>{svc.description}</Text> : null}
      {svc.inclusions.length > 0 && (
        <Card><Text variant="label">What’s included</Text>{svc.inclusions.map((i) => <Text key={i}>✓ {i}</Text>)}</Card>
      )}
      <Section title="Pros near you">
        {pros.data?.length === 0 && <Empty title="No pros online yet" body="Book anyway — we’ll match you with the next available pro." />}
        {pros.data?.map((p) => (
          <Card key={p.id} onPress={() => router.push({ pathname: "/book/[serviceId]", params: { serviceId: svc.id, proId: p.id, proName: p.fullName } })}>
            <Row justify="space-between"><Text variant="bodyBold">{p.fullName}</Text>{p.verified && <Pill tone="ok" label="Verified" />}</Row>
            <Text variant="small" muted>★ {p.ratingAvg.toFixed(1)} ({p.ratingCount}) · {p.completedJobs} jobs{p.distanceKm != null ? ` · ${p.distanceKm.toFixed(1)} km` : ""}</Text>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: space(1) }}><Text>{p.priceCents != null ? peso(p.priceCents) : ""}</Text><Text variant="small" muted>{p.isOnline ? "Online now" : "Offline"}</Text></View>
          </Card>
        ))}
      </Section>
    </Screen>
  );
}
