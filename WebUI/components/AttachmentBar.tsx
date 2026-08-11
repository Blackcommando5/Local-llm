'use client';

import { FileText, FileType, X } from 'lucide-react';

import { useChatStore } from '@/lib/store';

export function AttachmentBar() {
  const attachments = useChatStore((s) => s.attachments);
  const removeAttachment = useChatStore((s) => s.removeAttachment);

  if (!attachments.length) return null;

  return (
    <div className="flex w-full max-w-[740px] flex-wrap gap-2.5 px-3.5 pt-2.5 pb-1">
      {attachments.map((a) =>
        a.type === 'image' ? (
          <div
            key={a.id}
            className="relative h-15 w-15 overflow-hidden rounded-[10px] border border-bd"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.previewUrl} alt={a.name} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label={`Remove ${a.name}`}
              onClick={() => removeAttachment(a.id)}
              className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white"
            >
              <X size={10} />
            </button>
          </div>
        ) : (
          <div
            key={a.id}
            className="flex items-center gap-2.5 rounded-token border border-bd bg-bg3 px-3.5 py-2"
          >
            {a.kind === 'pdf' ? (
              <FileType size={22} className="text-grad1" />
            ) : (
              <FileText size={22} className="text-grad1" />
            )}
            <div className="flex max-w-[130px] flex-col">
              <strong className="truncate text-xs text-t1">{a.name}</strong>
              <span className="text-[10px] text-t3">
                {a.kind === 'pdf'
                  ? `${a.pages || '?'} page${a.pages === 1 ? '' : 's'}`
                  : `Text file · ~${a.text.length.toLocaleString()} chars`}
              </span>
            </div>
            <button
              type="button"
              aria-label={`Remove ${a.name}`}
              onClick={() => removeAttachment(a.id)}
              className="text-t3 transition-colors hover:text-danger"
            >
              <X size={12} />
            </button>
          </div>
        ),
      )}
    </div>
  );
}
