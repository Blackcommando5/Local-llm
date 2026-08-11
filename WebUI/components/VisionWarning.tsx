'use client';

import { TriangleAlert } from 'lucide-react';

import { useChatStore } from '@/lib/store';

export function VisionWarning() {
  const attachments = useChatStore((s) => s.attachments);
  const model = useChatStore((s) => s.model);
  const isVision = useChatStore((s) => s.isVision);

  const hasImage = attachments.some((a) => a.type === 'image');
  if (!hasImage || !model || isVision(model)) return null;

  return (
    <div className="mb-2 flex w-full max-w-[740px] items-center gap-2 rounded-[10px] border border-[rgba(253,176,57,0.2)] bg-[rgba(253,176,57,0.08)] px-4 py-2.5 text-[13px] text-warn">
      <TriangleAlert size={14} className="shrink-0" />
      <span>
        <strong>{model}</strong> is text-only (no vision projector). Sending an image
        will fail. Pick a model marked with the eye icon in the model menu.
      </span>
    </div>
  );
}
