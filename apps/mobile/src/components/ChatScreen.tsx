import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { time } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { Button, ErrorBox, Header, Text } from "@/components/ui";
import { fonts, radius, space } from "@/theme";

/** C10 / P-chat · In-app chat (phone numbers and links are hidden by the API moderator). Shared by both modes. */
export function ChatScreen({ bookingId }: { bookingId: string }) {
  const { profile } = useAuth(); const t = useTheme(); const qc = useQueryClient();
  const key = ["messages", bookingId];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<MessageDTO[]>(`/bookings/${bookingId}/messages`) });
  useRealtimeInvalidate("messages", `booking_id=eq.${bookingId}`, [key]);
  const [text, setText] = useState("");
  const list = useRef<FlatList<MessageDTO>>(null);
  const send = useMutation({
    mutationFn: (body: string) => api.post<MessageDTO>(`/bookings/${bookingId}/messages`, { body }),
    onSuccess: (m) => { setText(""); qc.setQueryData<MessageDTO[]>(key, (old) => [...(old ?? []), m]); },
  });
  useEffect(() => { if (q.data?.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50); }, [q.data?.length]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingHorizontal: space(4) }}><Header title="Chat" onBack={() => router.back()} /></View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList ref={list} data={q.data ?? []} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: space(4), gap: space(2) }}
          ListEmptyComponent={<Text muted style={{ textAlign: "center", marginTop: space(10) }}>Say hi and share any details about the job.</Text>}
          renderItem={({ item }) => {
            const mine = item.senderId === profile?.id;
            return (
              <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", backgroundColor: mine ? t.primary : t.card, borderRadius: radius.lg, padding: space(3), borderWidth: mine ? 0 : 1, borderColor: t.line }}>
                <Text color={mine ? t.onPrimary : t.text}>{item.body}</Text>
                <Text variant="small" color={mine ? t.onPrimary : t.mut} style={{ opacity: 0.7, marginTop: 2 }}>{time(item.createdAt)}</Text>
              </View>
            );
          }} />
        {send.error && <View style={{ paddingHorizontal: space(4) }}><ErrorBox message={errorMessage(send.error)} /></View>}
        <View style={{ flexDirection: "row", gap: space(2), padding: space(3), borderTopWidth: 1, borderColor: t.line, backgroundColor: t.card }}>
          <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={t.mut} multiline maxLength={2000}
            style={{ flex: 1, minHeight: 46, maxHeight: 120, borderRadius: radius.lg, paddingHorizontal: space(3.5), paddingVertical: space(3), backgroundColor: t.input, color: t.text, borderWidth: 1, borderColor: t.line, fontFamily: fonts.bodySemi, fontSize: 15 }} />
          <Button title="Send" disabled={!text.trim()} loading={send.isPending} onPress={() => send.mutate(text.trim())} style={{ minHeight: 46 }} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

