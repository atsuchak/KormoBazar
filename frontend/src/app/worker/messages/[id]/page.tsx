import { ChatThread } from "@/components/chat/ChatThread";

export default function WorkerChatPage() {
  return <ChatThread back="/worker/messages" worker />;
}
