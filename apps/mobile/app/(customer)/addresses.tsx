import { Alert } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AddressDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { Button, Card, Empty, Header, Pill, Row, Screen, Text } from "@/components/ui";

export default function Addresses() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["addresses"], queryFn: () => api.get<AddressDTO[]>("/me/addresses") });
  const refresh = () => qc.invalidateQueries({ queryKey: ["addresses"] });
  return (
    <Screen footer={<Button title="Add address" onPress={() => router.push("/address-new")} />}>
      <Header title="Saved addresses" onBack={router.back} />
      {q.data?.length === 0 && <Empty title="No addresses yet" />}
      {q.data?.map((a) => (
        <Card key={a.id}>
          <Row justify="space-between"><Text variant="bodyBold">{a.label}</Text>{a.isDefault && <Pill tone="info" label="Default" />}</Row>
          <Text muted>{a.line1}, {a.city}</Text>
          <Row>
            {!a.isDefault && <Button kind="outline" title="Make default" style={{ flex: 1, minHeight: 40 }} onPress={() => api.patch(`/me/addresses/${a.id}`, { isDefault: true }).then(refresh).catch((e) => Alert.alert(errorMessage(e)))} />}
            <Button kind="danger" title="Remove" style={{ flex: 1, minHeight: 40 }} onPress={() => Alert.alert("Remove this address?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => api.delete(`/me/addresses/${a.id}`).then(refresh).catch((e) => Alert.alert(errorMessage(e))) }])} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
