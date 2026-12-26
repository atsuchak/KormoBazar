"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SECONDARY_BUTTON } from "@/components/auth/styles";
import { Icon } from "@/components/worker/icons";
import { chatContent } from "@/data/chatContent";
import { fetchMessages } from "@/lib/api";
import { useLanguage } from "@/lib/language";

interface PastChatLinkProps {
  chatId: number;
  /** Where the single chats of this user live. */
  basePath: string;
  className?: string;
}

/** The way to the messages of work or a rental that is over. Shows nothing when nobody wrote. */
export function PastChatLink({ chatId, basePath, className = "" }: PastChatLinkProps) {
  const [lang] = useLanguage();
  const [found, setFound] = useState(false);

  useEffect(() => {
    let active = true;
    // Without messages there is no chat any more, and the server says "not found".
    fetchMessages(chatId).then(
      ({ items }) => active && setFound(items.length > 0),
      () => undefined
    );
    return () => {
      active = false;
    };
  }, [chatId]);

  if (!found) return null;
  return (
    <Link href={`${basePath}/${chatId}`} className={`${SECONDARY_BUTTON} gap-2 ${className}`}>
      <Icon name="messages" className="h-5 w-5" />
      {chatContent[lang].past}
    </Link>
  );
}
