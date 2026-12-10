import { useLocalSearchParams } from "expo-router";
import { ChatView } from "@/screens/ChatView";

/** H2 · Chat (BF-Chat) */
export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatView bookingId={id} side="customer" />;
}
