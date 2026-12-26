"use client";

import { ChatList } from "@/components/chat/ChatList";
import { chatContent } from "@/data/chatContent";
import { useLanguage } from "@/lib/language";

export default function CustomerMessagesPage() {
  const [lang] = useLanguage();
  return (
    <>
      <h1 className="px-5 pb-4 pt-5 text-[30px] font-semibold leading-[1.3]">{chatContent[lang].title}</h1>
      <ChatList basePath="/messages" />
    </>
  );
}
