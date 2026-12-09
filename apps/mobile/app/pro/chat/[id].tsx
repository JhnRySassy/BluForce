import { useLocalSearchParams } from "expo-router";
import { ChatScreen } from "@/components/ChatScreen";
export default function ProChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatScreen bookingId={id} />;
}
