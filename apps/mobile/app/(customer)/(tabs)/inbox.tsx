import { useCallback, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { account } from "@/services";
import { ago, stamp } from "@/lib/format";
import { hrefOf, lookOf } from "@/lib/notificationStyle";
import { Avatar, Card, Empty, Screen, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I2 · Inbox (BF-Inbox): Messages (chats + BLUFORCE Support) and Updates. */
export default function Inbox() {
  const { tab: t0 } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(t0 === "1" ? 1 : 0);
  const inbox = useQuery({
    queryKey: ["inbox", "customer"],
    queryFn: () => account.inbox("customer"),
  });
  // Refresh whenever the tab is shown again (e.g. after reading a chat) so dots clear/appear.
  useFocusEffect(
    useCallback(() => {
      void inbox.refetch();
    }, [inbox.refetch]),
  );
  const notifs = useQuery({
    queryKey: ["notifications"],
    queryFn: () => account.notifications(50),
  });
  const unread = notifs.data?.items.filter((n) => !n.readAt).length ?? 0;
  const chats = inbox.data?.chats ?? [];
  const sup = inbox.data?.support;
  return (
    <Screen
      nav
      refreshing={inbox.isRefetching}
      onRefresh={() => {
        void inbox.refetch();
        void notifs.refetch();
      }}
    >
      <T d s={34}>
        Inbox
      </T>
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          gap: 22,
          borderBottomWidth: 1,
          borderBottomColor: C.starOff,
        }}
      >
        {["Messages", `Updates${unread ? ` · ${unread}` : ""}`].map((n, i) => (
          <Tap
            key={n}
            role="tab"
            a11y={n}
            onPress={() => setTab(i)}
            style={{
              paddingVertical: 12,
              borderBottomWidth: 3,
              borderBottomColor: tab === i ? C.night : "transparent",
              marginBottom: -1,
            }}
          >
            <T s={15} w={800} c={tab === i ? C.night : C.slate}>
              {n}
            </T>
          </Tap>
        ))}
      </View>
      {tab === 0 && (
        <View style={{ gap: 4 }}>
          {chats.map((c) => (
            <Tap
              key={c.bookingId}
              onPress={() => router.push(`/chat/${c.bookingId}`)}
              style={{
                flexDirection: "row",
                gap: 12,
                alignItems: "center",
                paddingVertical: 12,
                paddingHorizontal: 4,
                borderBottomWidth: 1,
                borderBottomColor: C.line,
              }}
            >
              <Avatar
                name={c.name}
                uri={c.avatarUrl}
                size={52}
                radius={18}
                fg={C.blue}
                fs={15}
              />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <T s={15} w={700}>
                    {c.name}
                  </T>
                  <T s={12} mut>
                    {stamp(c.at)}
                  </T>
                </View>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <T s={13} mut lines={1} flex>
                    {c.mine ? "You: " : ""}
                    {c.lastMessage}
                  </T>
                  {c.unread && (
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 999,
                        backgroundColor: C.red,
                      }}
                      accessibilityLabel="Unread"
                    />
                  )}
                </View>
              </View>
            </Tap>
          ))}
          <Tap
            onPress={() => router.push("/support")}
            style={{
              flexDirection: "row",
              gap: 12,
              alignItems: "center",
              paddingVertical: 12,
              paddingHorizontal: 4,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
            }}
          >
            <Avatar
              name="B"
              size={52}
              radius={18}
              bg={C.night}
              fg={C.white}
              fs={15}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <T s={15} w={700}>
                  BLUFORCE Support
                </T>
                {sup && (
                  <T s={12} mut>
                    {stamp(sup.createdAt)}
                  </T>
                )}
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <T s={13} mut lines={1} flex>
                  {sup ? sup.body : "Real people, 24/7. Tap to chat."}
                </T>
                {inbox.data?.supportUnread && (
                  <View
                    accessibilityLabel="Unread"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: C.red,
                    }}
                  />
                )}
              </View>
            </View>
          </Tap>
          {chats.length === 0 && (
            <T s={13} mut center style={{ marginTop: 16 }}>
              Messages with your pros show up here once a booking is accepted.
            </T>
          )}
        </View>
      )}
      {tab === 1 && (
        <View style={{ gap: 10 }}>
          {notifs.data?.items.length === 0 && (
            <Empty
              icon="bell"
              title="No updates yet"
              body="Booking, payment and promo updates will show up here."
            />
          )}
          {notifs.data?.items.map((n) => {
            const look = lookOf(n);
            const href = hrefOf(n);
            return (
              <Card
                key={n.id}
                onPress={
                  href
                    ? () => {
                        void account.markRead([n.id]);
                        router.push(href);
                      }
                    : undefined
                }
                style={{ flexDirection: "row", gap: 12, padding: 14 }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: look.bg,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name={look.icon} size={20} color={look.fg} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T s={14} w={700}>
                    {n.title}
                  </T>
                  <T s={13} mut>
                    {n.body}
                  </T>
                  <T s={11} mut>
                    {ago(n.createdAt)}
                  </T>
                </View>
                {!n.readAt && (
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: C.blue,
                    }}
                  />
                )}
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
