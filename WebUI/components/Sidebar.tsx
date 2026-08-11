'use client';

import { MessageSquare, Moon, Plus, Sun, Trash2 } from 'lucide-react';

import { BrandTile } from '@/components/BrandMark';
import { cn } from '@/lib/cn';
import { useChatStore } from '@/lib/store';

export function Sidebar() {
  const open = useChatStore((s) => s.sidebarOpen);
  const convs = useChatStore((s) => s.convs);
  const curId = useChatStore((s) => s.curId);
  const theme = useChatStore((s) => s.theme);
  const streaming = useChatStore((s) => s.streaming);

  const createConv = useChatStore((s) => s.createConv);
  const switchConv = useChatStore((s) => s.switchConv);
  const deleteConv = useChatStore((s) => s.deleteConv);
  const clearAll = useChatStore((s) => s.clearAll);
  const toggleTheme = useChatStore((s) => s.toggleTheme);

  const ThemeIcon = theme === 'dark' ? Moon : Sun;

  return (
    <aside
      role="navigation"
      aria-label="Chat history"
      className={cn(
        'z-50 flex flex-col overflow-hidden border-r border-bd bg-bg2 transition-[width,min-width,transform] duration-200 ease-in-out',
        'max-md:fixed max-md:top-0 max-md:left-0 max-md:h-full',
        open
          ? 'w-[var(--sb-w)] min-w-[var(--sb-w)] translate-x-0'
          : 'pointer-events-none w-0 min-w-0 -translate-x-full',
      )}
    >
      {/* Header */}
      <div className="flex flex-col gap-2 px-3 pt-4 pb-3">
        <div className="flex items-center gap-[9px] px-1.5 pb-2">
          <BrandTile className="h-7 w-7" />
          <span className="text-[15px] font-semibold tracking-[-0.3px] text-t1">
            Portable AI
          </span>
        </div>

        <button
          type="button"
          aria-label="New chat"
          disabled={streaming}
          onClick={createConv}
          className="flex w-full items-center justify-center gap-2 rounded-pill border border-bd bg-transparent px-4 py-2.5 text-[13.5px] font-medium text-t2 transition-colors hover:border-bd2 hover:bg-bgh hover:text-t1 disabled:opacity-50 disabled:hover:bg-transparent"
        >
          <Plus size={14} />
          <span>New chat</span>
        </button>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 py-1">
        {convs.map((c) => (
          <div
            key={c.id}
            onClick={() => switchConv(c.id)}
            className={cn(
              'group relative mb-px flex cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-[9px] transition-colors duration-150 hover:bg-bgh',
              c.id === curId && 'bg-bga',
            )}
          >
            <MessageSquare size={13} className="shrink-0 text-t3" />
            <span
              className={cn(
                'flex-1 truncate text-[13px]',
                c.id === curId ? 'text-t1' : 'text-t2',
              )}
            >
              {c.title}
            </span>
            <button
              type="button"
              aria-label="Delete chat"
              onClick={(e) => {
                e.stopPropagation();
                deleteConv(c.id);
              }}
              className="shrink-0 rounded-md px-[5px] py-1 text-t3 opacity-0 transition-[opacity,color] duration-150 group-hover:opacity-100 hover:text-danger"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-1 border-t border-bd px-3 py-2.5">
        <button
          type="button"
          aria-label="Toggle theme"
          title="Toggle theme"
          onClick={toggleTheme}
          className="flex items-center justify-center rounded-lg p-2 text-t3 transition-colors duration-150 hover:bg-bgh hover:text-t1"
        >
          <ThemeIcon size={15} />
        </button>
        <div className="flex-1" />
        <button
          type="button"
          aria-label="Clear all chats"
          title="Clear all chats"
          disabled={streaming}
          onClick={clearAll}
          className="flex items-center justify-center rounded-lg p-2 text-t3 transition-colors duration-150 hover:bg-bgh hover:text-t1 disabled:opacity-50"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </aside>
  );
}
