import { Alert, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { ago, shortDate } from "@/lib/format";
import { Btn, Card, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I14b · Trusted devices (BF-Devices) */
export default function Devices() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["devices"],
    queryFn: () => account.devices(),
  });
  const done = () => qc.invalidateQueries({ queryKey: ["devices"] });
  const one = useMutation({
    mutationFn: (id: string) => account.signOutDevice(id),
    onSuccess: done,
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  const others = useMutation({
    mutationFn: () => account.signOutOthers(),
    onSuccess: done,
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  const list = [...(q.data ?? [])].sort(
    (a, b) => Number(b.current) - Number(a.current),
  );
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Trusted devices" titleSize={26} fallback="/privacy" />
      {list.map((d) => (
        <Card key={d.id} style={{ padding: 16, gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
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
              <Icon name="phone" size={22} color={C.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <T w={700}>{d.name}</T>
              <T s={13} mut>
                {d.location ? `${d.location} · ` : ""}
                {d.current
                  ? "Active now"
                  : `Last active ${ago(d.lastActiveAt) === "Yesterday" ? "yesterday" : shortDate(d.lastActiveAt)}`}
              </T>
            </View>
            {d.current && (
              <View
                style={{
                  paddingVertical: 4,
                  paddingHorizontal: 10,
                  borderRadius: 99,
                  backgroundColor: C.okBg,
                }}
              >
                <T s={11} w={800} c={C.ok}>
                  THIS DEVICE
                </T>
              </View>
            )}
          </View>
          {!d.current && (
            <Btn
              kind="line"
              title="Sign out this device"
              loading={one.isPending && one.variables === d.id}
              onPress={() => one.mutate(d.id)}
            />
          )}
        </Card>
      ))}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn
          kind="line"
          title="Sign out of all other devices"
          loading={others.isPending}
          disabled={list.length < 2}
          onPress={() => others.mutate()}
        />
      </View>
    </Screen>
  );
}
