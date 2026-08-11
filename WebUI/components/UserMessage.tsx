'use client';

import { memo } from 'react';
import { FileText, FileType } from 'lucide-react';

import type { Message } from '@/lib/types';

/**
 * Older messages predate `displayContent` and stored the document-augmented
 * prompt in `content`. Recover the user's own text from the marker the
 * original UI appended.
 */
function displayText(msg: Message): string {
  if (msg.displayContent !== undefined) return msg.displayContent;
  const raw = msg.content;
  if (raw.includes('\n\n---\nUser: ')) return raw.split('\n\n---\nUser: ').pop() ?? '';
  return raw;
}

export const UserMessage = memo(function UserMessage({ msg }: { msg: Message }) {
  const text = displayText(msg).trim();
  const attachments = msg._attachments ?? [];

  return (
    <div className="flex animate-msg-in justify-end gap-3.5 pt-4 pb-1.5">
      <div className="flex max-w-[82%] flex-col items-end max-md:max-w-[88%]">
        {text ? (
          <div className="inline-block rounded-[22px] rounded-tr-[5px] border border-bd bg-bg-u px-[18px] py-3">
            <div className="text-[15px] leading-[1.72] break-words whitespace-pre-wrap text-t1">
              {text}
            </div>
          </div>
        ) : null}

        {attachments.length ? (
          <div className="mt-1.5 flex flex-col items-end gap-1.5">
            {attachments.map((a) =>
              a.type === 'image' && a.b64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={a.id}
                  alt={a.name}
                  src={`data:${a.mime || 'image/jpeg'};base64,${a.b64}`}
                  className="block max-w-[280px] rounded-token border border-bd"
                />
              ) : a.type === 'doc' ? (
                <div
                  key={a.id}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-bd bg-bg3 px-3 py-1.5 text-xs text-t2"
                >
                  {a.kind === 'pdf' ? (
                    <FileType size={13} className="text-grad1" />
                  ) : (
                    <FileText size={13} className="text-grad1" />
                  )}
                  {a.name || 'Document'}
                </div>
              ) : null,
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-bd bg-bg3 text-[11px] font-bold text-t2">
        U
      </div>
    </div>
  );
});
