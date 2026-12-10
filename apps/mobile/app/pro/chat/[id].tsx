import { useLocalSearchParams } from "expo-router";
import { ChatView } from "@/screens/ChatView";

/** P4d · Chat with the customer (BF-T-Chat) */
export default function ProChat() {
  const { id, draft } = useLocalSearchParams<{ id: string; draft?: string }>();
  return <ChatView bookingId={id} side="pro" initialDraft={draft} />;
}
