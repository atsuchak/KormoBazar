"use client";

import { ChatList } from "@/components/chat/ChatList";
import { PageTitle } from "@/components/worker/WorkerShell";
import { chatContent } from "@/data/chatContent";
import { useLanguage } from "@/lib/language";

export default function WorkerMessagesPage() {
  const [lang] = useLanguage();
  return (
    <>
      <PageTitle>{chatContent[lang].title}</PageTitle>
      <ChatList basePath="/worker/messages" worker />
    </>
  );
}
