'use client';

import { useChatStore } from '@/lib/store';

export function Toasts() {
  const toasts = useChatStore((s) => s.toasts);

  return (
    <div className="pointer-events-none fixed bottom-[90px] left-1/2 z-[300] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="toast-anim rounded-[10px] border border-bd bg-tst px-5 py-[9px] text-[13px] whitespace-nowrap text-t1 shadow-[0_4px_20px_rgba(0,0,0,0.35)]"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
