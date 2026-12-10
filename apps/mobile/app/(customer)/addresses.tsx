import { Alert, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { Btn, Card, Empty, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I12 · Saved addresses (BF-Addresses) */
export default function Addresses() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["addresses"],
    queryFn: () => account.addresses(),
  });
  const del = useMutation({
    mutationFn: (id: string) => account.deleteAddress(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  const makeDefault = useMutation({
    mutationFn: (id: string) => account.updateAddress(id, { isDefault: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  });
  const list = q.data ?? [];
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top
        title="Saved addresses"
        titleSize={26}
        sub={`${list.length} address${list.length === 1 ? "" : "es"}`}
        fallback="/account"
      />
      <View
        style={{
          height: 150,
          borderRadius: 24,
          backgroundColor: C.infoBg,
          borderWidth: 1,
          borderColor: "#D5DBF5",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            position: "absolute",
            opacity: 0.22,
            right: -10,
            bottom: -22,
          }}
        >
          <Icon name="map" size={150} color={C.blue} width={1.2} />
        </View>
        <Icon name="pin" size={44} color={C.blue} />
      </View>
      {list.length === 0 && !q.isLoading && (
        <Empty
          icon="pin"
          title="No addresses yet"
          body="Add where you need help so pros can find you."
        />
      )}
      {list.map((a) => (
        <Card key={a.id} style={{ padding: 16, gap: 12 }}>
          <View
            style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}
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
              <Icon name="pin" size={22} color={C.blue} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View
                style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
              >
                <T s={16} w={700}>
                  {a.label}
                </T>
                {a.isDefault ? (
                  <View
                    style={{
                      paddingVertical: 3,
                      paddingHorizontal: 10,
                      borderRadius: 99,
                      backgroundColor: C.night,
                    }}
                  >
                    <T s={11} w={800} c={C.volt}>
                      DEFAULT
                    </T>
                  </View>
                ) : (
                  <Tap onPress={() => makeDefault.mutate(a.id)}>
                    <T s={12} w={800} c={C.blue}>
                      Make default
                    </T>
                  </Tap>
                )}
              </View>
              <T s={14}>
                {a.line1}
                {a.city ? `, ${a.city}` : ""}
              </T>
              <T s={13} mut>
                {a.notes || "Gate code shared with your pro after they accept"}
              </T>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn
              kind="line"
              small
              title="Edit"
              icon="edit"
              a11y={`Edit ${a.label}`}
              style={{ flex: 1, minHeight: 48 }}
              onPress={() =>
                router.push({ pathname: "/location", params: { edit: a.id } })
              }
            />
            <Btn
              kind="line"
              title=""
              icon={<Icon name="trash" size={18} color={C.red} />}
              a11y={`Delete ${a.label}`}
              style={{ width: 56, minHeight: 48, paddingHorizontal: 0 }}
              onPress={() =>
                Alert.alert(`Delete ${a.label}?`, undefined, [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => del.mutate(a.id),
                  },
                ])
              }
            />
          </View>
        </Card>
      ))}
      <Btn
        title="Add new address"
        icon="plus"
        onPress={() => router.push("/location")}
      />
      <T s={12} lh={1.5} c={C.slate} center>
        Pros only see your full address after they accept a booking.
      </T>
    </Screen>
  );
}
