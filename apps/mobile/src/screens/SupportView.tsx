import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupportMessageDTO } from "@bluforce/shared";
import { useAuth } from "@/providers/AuthProvider";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { time } from "@/lib/format";
import { Avatar, Circle, ErrorNote, In, T, Tap, goBack, useDark } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";
import { supabase } from "@/lib/supabase";

/** I6 / P7j · "Talk to us" — chat with BLUFORCE Support, styled like H2 / P4d. */
export function SupportView({ fallback }: { fallback: string }) {
  const dark = useDark();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["support"], queryFn: () => account.support(), refetchInterval: 20_000 });
  useEffect(() => {
    if (!profile) return;
    const ch = supabase.channel(`rt:support:${profile.id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `user_id=eq.${profile.id}` }, () => void qc.invalidateQueries({ queryKey: ["support"] })).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [profile, qc]);
  const send = useMutation({ mutationFn: (b: string) => account.sendSupport(b), onSuccess: (list) => qc.setQueryData(["support"], list) });
  const [draft, setDraft] = useState("");
  const list = useRef<FlatList<SupportMessageDTO>>(null);
  const msgs = q.data ?? [];
  useEffect(() => { if (msgs.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50); }, [msgs.length]);
  const go = () => { const v = draft.trim(); if (!v) return; send.mutate(v); setDraft(""); };
  return (
    <SafeAreaView edges={["top", "left", "right", "bottom"]} style={{ flex: 1, backgroundColor: dark ? C.night : C.white }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: dark ? C.p2 : C.muteBg }}>
          <Circle onPress={() => goBack(fallback as never)} />
          <Avatar name="B" size={44} radius={14} bg={dark ? C.volt : C.night} fg={dark ? C.night : C.white} fs={14} />
          <View style={{ flex: 1 }}><T w={700}>BLUFORCE Support</T><T s={12} w={700} c={C.go}>● Real people, 24/7</T></View>
        </View>
        <FlatList ref={list} data={msgs} keyExtractor={(m) => m.id} style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 10 }}
          ListEmptyComponent={<T s={13} mut center style={{ marginTop: 30 }}>{q.isLoading ? "Loading…" : "Tell us what you need help with. An agent will reply here."}</T>}
          renderItem={({ item }) => {
            const mine = !item.fromSupport;
            const bg = mine ? (dark ? C.volt : C.night) : dark ? "#1F2A4D" : C.chalk;
            const fg = mine ? (dark ? C.night : C.white) : dark ? C.white : C.night;
            return (
              <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "78%", gap: 4 }}>
                <View style={{ paddingVertical: 12, paddingHorizontal: 14, backgroundColor: bg, borderRadius: 20, ...(mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }) }}><T s={14} lh={1.45} c={fg}>{item.body}</T></View>
                <T s={11} mut style={{ alignSelf: mine ? "flex-end" : "flex-start" }}>{time(item.createdAt)}</T>
              </View>
            );
          }} />
        {send.error && <View style={{ paddingHorizontal: 20 }}><ErrorNote message={errorMessage(send.error)} /></View>}
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingTop: 12, paddingHorizontal: 20, paddingBottom: 20 }}>
          <View style={{ flex: 1 }}><In value={draft} onChangeText={setDraft} placeholder="Message BLUFORCE Support" box={{ borderRadius: 999, minHeight: 48 }} style={{ minHeight: 44 }} onSubmitEditing={go} returnKeyType="send" /></View>
          <Tap a11y="Send" onPress={go} style={{ width: 48, height: 48, borderRadius: 999, backgroundColor: C.volt, alignItems: "center", justifyContent: "center" }}><Icon name="navArrow" size={20} color={C.night} /></Tap>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
