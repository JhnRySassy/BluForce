import React, { useEffect, useRef, useState } from "react";
import { FlatList, Image, KeyboardAvoidingView, Platform, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import type { MessageDTO } from "@bluforce/shared";
import { useBooking } from "@/hooks/useBooking";
import { PHOTO_PREFIX, useChat } from "@/hooks/useChat";
import { bookings, pro as proApi } from "@/services";
import { errorMessage } from "@/lib/api";
import { firstName, shortName, time, whenRelative } from "@/lib/format";
import { Avatar, Chip, Circle, ErrorNote, In, T, Tap, goBack } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** H2 · Chat (customer, white) and P4d · Chat with customer (pro, dark). Same data, two drawings. */
export function ChatView({ bookingId, side, initialDraft }: { bookingId: string; side: "customer" | "pro"; initialDraft?: string }) {
  const chat = useChat(bookingId);
  const cust = useBooking(side === "customer" ? bookingId : undefined);
  const job = useQuery({ queryKey: ["job", bookingId], queryFn: () => proApi.job(bookingId), enabled: side === "pro" });
  const b = side === "customer" ? cust.data : job.data;
  const other = side === "customer" ? b?.pro?.fullName : b?.customer.fullName;
  const [draft, setDraft] = useState(initialDraft ?? "");
  const list = useRef<FlatList<MessageDTO>>(null);
  const msgs = chat.data ?? [];
  useEffect(() => { if (msgs.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50); }, [msgs.length]);
  const send = (t: string) => { const v = t.trim(); if (!v) return; chat.send.mutate(v); setDraft(""); };
  const quick = side === "customer" ? ["Okay, thank you!", "Call me when here", "I'm home"] : ["I’m on my way", "Running 10 min late", "I’ve arrived"];
  const dark = side === "pro";
  const callHref = side === "customer" ? `/call/${bookingId}` : `/pro/call/${bookingId}`;
  const status = b ? (b.status === "EN_ROUTE" ? "On the way" : b.status === "ARRIVED" ? "Arrived" : b.status === "IN_PROGRESS" || b.status === "EXTRA_WORK_PENDING" ? "Working" : "Booked") : "";

  const bubble = ({ item }: { item: MessageDTO }) => {
    const mine = item.senderId === chat.me;
    const photo = item.body.startsWith(PHOTO_PREFIX) ? item.body.slice(PHOTO_PREFIX.length) : null;
    const bg = mine ? (dark ? C.volt : C.night) : dark ? "#1F2A4D" : C.chalk;
    const fg = mine ? (dark ? C.night : C.white) : dark ? C.white : C.night;
    const radius = mine ? { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 6 } : { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 6 };
    return (
      <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: dark ? 260 : "78%", gap: 4, marginBottom: 10 }}>
        <View style={[{ paddingVertical: 12, paddingHorizontal: 14, backgroundColor: bg }, radius]}>
          {photo ? <ChatPhoto bookingId={bookingId} path={photo} /> : <T s={14} lh={1.45} c={fg}>{item.body}</T>}
          {dark && <T s={11} c={fg} style={{ opacity: 0.7, marginTop: 2 }}>{time(item.createdAt)}</T>}
        </View>
        {!dark && <T s={11} mut style={{ alignSelf: mine ? "flex-end" : "flex-start" }}>{time(item.createdAt)}</T>}
      </View>
    );
  };

  return (
    <SafeAreaView edges={["top", "left", "right", "bottom"]} style={{ flex: 1, backgroundColor: dark ? C.night : C.white }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {dark ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 20, paddingTop: 20 }}>
            <Circle onPress={() => goBack(`/pro/job/${bookingId}`)} />
            <View style={{ flex: 1 }}><T d s={26} lh={1.1} c={C.white}>{shortName(other) || "Customer"}</T><T s={12} c={C.pm}>{b ? `${b.service.name}${b.quantity > 1 ? ` × ${b.quantity}` : ""}` : ""}</T></View>
            <Circle icon="phone" iconSize={20} a11y="Call" onPress={() => router.push(callHref)} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.muteBg }}>
            <Circle onPress={() => goBack(`/track/${bookingId}`)} />
            <Avatar name={other} uri={b?.pro?.avatarUrl} size={44} radius={14} bg={C.infoBg} fs={14} />
            <View style={{ flex: 1 }}><T w={700}>{shortName(other) || "Your pro"}</T><T s={12} w={700} c={C.go}>● {status}{b ? ` · ${b.service.name}` : ""}</T></View>
            <Circle icon="phoneZ" iconSize={20} a11y="Call" onPress={() => router.push(callHref)} />
          </View>
        )}
        <FlatList ref={list} data={msgs} keyExtractor={(m) => m.id} renderItem={bubble} style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20 }}
          ListHeaderComponent={!dark && b ? <View style={{ alignSelf: "center", paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.chalk, marginBottom: 10 }}><T s={11} w={700} mut>Booking #{b.code} · {whenRelative(b.createdAt).split(" · ")[0]}</T></View> : undefined}
          ListEmptyComponent={<T s={13} mut center style={{ marginTop: 30 }}>{chat.isLoading ? "Loading…" : `Say hi to ${firstName(other) || "them"}.`}</T>} />
        {(chat.send.error || chat.sendPhoto.error) && <View style={{ paddingHorizontal: 20 }}><ErrorNote message={errorMessage(chat.send.error ?? chat.sendPhoto.error)} /></View>}
        <View style={{ paddingHorizontal: 20, flexDirection: "row", flexWrap: dark ? "wrap" : "nowrap", gap: 8, overflow: "hidden" }}>
          {quick.map((q) => <Chip key={q} label={q} onPress={() => send(q)} />)}
        </View>
        {dark ? (
          <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 }}>
            <View style={{ flex: 1 }}><In value={draft} onChangeText={setDraft} placeholder={`Message ${firstName(other) || "customer"}`} accessibilityLabel="Message" onSubmitEditing={() => send(draft)} returnKeyType="send" /></View>
            <Circle icon="send" iconSize={22} size={56} a11y="Send" bg={C.volt} fg={C.night} border={C.volt} onPress={() => send(draft)} />
          </View>
        ) : (
          <>
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingTop: 12, paddingHorizontal: 20, paddingBottom: 14 }}>
              <Circle icon="camera" iconSize={20} a11y="Attach photo" onPress={() => chat.sendPhoto.mutate()} />
              <View style={{ flex: 1 }}><In value={draft} onChangeText={setDraft} placeholder={`Message ${firstName(other) || "your pro"}`} box={{ borderRadius: 999, minHeight: 48 }} style={{ minHeight: 44 }} onSubmitEditing={() => send(draft)} returnKeyType="send" /></View>
              <Tap a11y="Send" onPress={() => send(draft)} style={{ width: 48, height: 48, borderRadius: 999, backgroundColor: C.volt, alignItems: "center", justifyContent: "center" }}><Icon name="navArrow" size={20} color={C.night} /></Tap>
            </View>
            <T s={11} mut center style={{ paddingHorizontal: 20, paddingBottom: 14 }}>For your safety, keep payments and calls inside BLUFORCE.</T>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ChatPhoto({ bookingId, path }: { bookingId: string; path: string }) {
  const q = useQuery({ queryKey: ["chat-photo", path], queryFn: () => bookings.photoUrl(bookingId, path), staleTime: 600_000 });
  return q.data?.url ? <Image source={{ uri: q.data.url }} style={{ width: 200, height: 150, borderRadius: 12 }} accessibilityLabel="Photo" /> : <T s={13}>📷 Photo</T>;
}
