'use client';

import { useEffect, type RefObject } from 'react';

import { AssistantMessage } from '@/components/AssistantMessage';
import { UserMessage } from '@/components/UserMessage';
import { useChatStore } from '@/lib/store';
import type { Conversation } from '@/lib/types';

export function MessageList({
  conv,
  scrollRef,
}: {
  conv: Conversation;
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const streaming = useChatStore((s) => s.streaming);
  const lastMsg = conv.msgs[conv.msgs.length - 1];

  // Follow the tail: re-pin on every new message and on each streamed repaint.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [scrollRef, conv.msgs.length, lastMsg?.content, lastMsg?.status]);

  return (
    <div className="mx-auto flex w-full max-w-[780px] flex-col px-6 pt-6 pb-4 max-md:px-4 max-md:pt-4 max-md:pb-3">
      {conv.msgs.map((msg, i) =>
        msg.role === 'user' ? (
          <UserMessage key={msg.id} msg={msg} />
        ) : (
          <AssistantMessage
            key={msg.id}
            msg={msg}
            isStreamingTail={streaming && i === conv.msgs.length - 1}
          />
        ),
      )}
    </div>
  );
}
