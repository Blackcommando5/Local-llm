'use client';

import { Menu, Moon, SlidersHorizontal, Sun } from 'lucide-react';

import { HardwareStats } from '@/components/HardwareStats';
import { cn } from '@/lib/cn';
import { useChatStore } from '@/lib/store';

export function TopBar({
  sysPanelOpen,
  onToggleSysPanel,
}: {
  sysPanelOpen: boolean;
  onToggleSysPanel: () => void;
}) {
  const convs = useChatStore((s) => s.convs);
  const curId = useChatStore((s) => s.curId);
  const theme = useChatStore((s) => s.theme);
  const globalSys = useChatStore((s) => s.globalSys);
  const toggleSidebar = useChatStore((s) => s.toggleSidebar);
  const toggleTheme = useChatStore((s) => s.toggleTheme);

  const conv = convs.find((c) => c.id === curId);
  const title = conv && conv.msgs.length > 0 ? conv.title : '';
  const ThemeIcon = theme === 'dark' ? Moon : Sun;

  return (
    <header className="z-10 flex min-h-14 shrink-0 items-center gap-2.5 px-4 py-2.5">
      <button
        type="button"
        aria-label="Toggle sidebar"
        onClick={() => toggleSidebar()}
        className="flex items-center justify-center rounded-lg p-2 text-t3 transition-colors duration-150 hover:bg-bgh hover:text-t1"
      >
        <Menu size={17} />
      </button>

      <div className="max-w-[300px] truncate text-[14.5px] font-medium text-t2 select-none">
        {title}
      </div>
      <div className="flex-1" />

      <button
        type="button"
        title="System Instructions"
        aria-expanded={sysPanelOpen}
        onClick={onToggleSysPanel}
        className={cn(
          'flex items-center gap-1.5 rounded-pill border bg-transparent px-3.5 py-1.5 text-[12.5px] font-medium transition-colors duration-150 hover:bg-bgh hover:text-t1',
          globalSys
            ? 'border-[rgba(66,133,244,0.35)] text-grad1'
            : 'border-bd text-t2 hover:border-bd2',
        )}
      >
        <SlidersHorizontal size={13} />
        <span className="hidden sm:inline">Instructions</span>
      </button>

      <HardwareStats />

      <button
        type="button"
        aria-label="Toggle theme"
        onClick={toggleTheme}
        className="flex items-center justify-center rounded-lg p-2 text-t3 transition-colors duration-150 hover:bg-bgh hover:text-t1 md:hidden"
      >
        <ThemeIcon size={17} />
      </button>
    </header>
  );
}
