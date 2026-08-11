'use client';

import { memo, useMemo } from 'react';
import { Copy, ThumbsDown, ThumbsUp, TriangleAlert } from 'lucide-react';

import { StarMark } from '@/components/BrandMark';
import { MarkdownView } from '@/components/MarkdownView';
import { cn } from '@/lib/cn';
import { formatDuration, formatRate } from '@/lib/format';
import { renderMarkdown, renderStreamingMarkdown } from '@/lib/markdown';
import { useChatStore } from '@/lib/store';
import type { Message } from '@/lib/types';

function Thinking({ label }: { label: string }) {
  return (
    <div className="inline-flex items-center gap-2.5 py-[9px] text-sm leading-none text-t2">
      <span>{label}</span>
      <span className="inline-flex items-center gap-[5px]">
        {[0, 0.16, 0.32].map((delay) => (
          <span
            key={delay}
            className="h-[7px] w-[7px] animate-typ-bounce rounded-full bg-t3"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
      </span>
    </div>
  );
}

function MessageStats({ msg }: { msg: Message }) {
  const m = msg.metrics;
  if (!m) return null;

  const parts: string[] = [];
  parts.push(
    m.done
      ? `${Number(m.outputTokens || 0).toLocaleString()} tokens`
      : `${formatRate(m.tokensPerSecond)} tok/s`,
  );
  if (m.done && Number.isFinite(m.elapsedMs)) parts.push(formatDuration(m.elapsedMs));
  if (m.stopped) parts.push('stopped');

  return (
    <div
      className={cn(
        'mt-2 flex min-h-5 items-center gap-2.5 text-xs leading-[1.35]',
        m.done ? 'text-t3' : 'text-t2',
      )}
    >
      {parts.map((part, i) => (
        <span key={part} className="flex items-center gap-2.5">
          {i > 0 ? (
            <span className="h-1 w-1 rounded-full bg-current opacity-55" />
          ) : null}
          {part}
        </span>
      ))}
    </div>
  );
}

export const AssistantMessage = memo(function AssistantMessage({
  msg,
  isStreamingTail,
}: {
  msg: Message;
  isStreamingTail: boolean;
}) {
  const rateMessage = useChatStore((s) => s.rateMessage);
  const copyMessage = useChatStore((s) => s.copyMessage);

  const html = useMemo(() => {
    if (!msg.content) return '';
    return isStreamingTail
      ? renderStreamingMarkdown(msg.content)
      : renderMarkdown(msg.content);
  }, [msg.content, isStreamingTail]);

  const showThinking = isStreamingTail && !msg.content && !msg.error;
  const stoppedEmpty = !msg.content && msg.metrics?.stopped;

  return (
    <div className="flex animate-msg-in gap-3.5 pt-4 pb-1.5 [&:hover_.msg-actions]:opacity-100">
      <div className="brand-gradient mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
        <StarMark className="h-4 w-4" />
      </div>

      <div className="min-w-0 max-w-[700px] flex-1">
        {msg.error ? (
          <div className="flex items-center gap-2 pt-[0.3rem] text-[15px] text-danger">
            <TriangleAlert size={15} />
            {msg.error}
          </div>
        ) : showThinking ? (
          <div className="pt-[0.3rem]">
            <Thinking label={msg.status || 'Thinking'} />
          </div>
        ) : stoppedEmpty ? (
          <div className="pt-[0.3rem] text-[15px] text-t3 italic">[Stopped]</div>
        ) : (
          <MarkdownView html={html} className="pt-[0.3rem]" />
        )}

        <MessageStats msg={msg} />

        {!isStreamingTail && !msg.error ? (
          <div className="msg-actions mt-2 flex gap-px opacity-0 transition-opacity duration-200">
            <button
              type="button"
              title="Copy"
              onClick={() => copyMessage(msg.id)}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-t3 transition-colors duration-150 hover:bg-bgh hover:text-t1"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              title="Good response"
              onClick={() => rateMessage(msg.id, 'like')}
              className={cn(
                'flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-bgh hover:text-t1',
                msg.liked ? 'text-grad1' : 'text-t3',
              )}
            >
              <ThumbsUp size={13} />
            </button>
            <button
              type="button"
              title="Bad response"
              onClick={() => rateMessage(msg.id, 'dislike')}
              className={cn(
                'flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-bgh hover:text-t1',
                msg.disliked ? 'text-danger' : 'text-t3',
              )}
            >
              <ThumbsDown size={13} />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
});
