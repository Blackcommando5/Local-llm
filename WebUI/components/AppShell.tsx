'use client';

import { useEffect, useRef, useState } from 'react';

import { Composer } from '@/components/Composer';
import { MessageList } from '@/components/MessageList';
import { Sidebar } from '@/components/Sidebar';
import { SystemPanel } from '@/components/SystemPanel';
import { Toasts } from '@/components/Toasts';
import { TopBar } from '@/components/TopBar';
import { Welcome } from '@/components/Welcome';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';
import { useChatStore } from '@/lib/store';
import { MOBILE_QUERY } from '@/lib/viewport';

const STATS_POLL_MS = 5000;
const MODELS_POLL_MS = 15000;

export function AppShell() {
  const init = useChatStore((s) => s.init);
  const refreshStats = useChatStore((s) => s.refreshStats);
  const refreshModels = useChatStore((s) => s.refreshModels);
  const addFiles = useChatStore((s) => s.addFiles);
  const toggleSidebar = useChatStore((s) => s.toggleSidebar);
  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const convs = useChatStore((s) => s.convs);
  const curId = useChatStore((s) => s.curId);

  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [sysPanelOpen, setSysPanelOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const chatRef = useRef<HTMLDivElement>(null);

  const conv = convs.find((c) => c.id === curId);
  const hasMessages = (conv?.msgs.length ?? 0) > 0;

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    void refreshStats();
    const id = setInterval(() => void refreshStats(), STATS_POLL_MS);
    return () => clearInterval(id);
  }, [refreshStats]);

  useEffect(() => {
    const id = setInterval(() => void refreshModels(), MODELS_POLL_MS);
    return () => clearInterval(id);
  }, [refreshModels]);

  // Collapse the sidebar when the window shrinks past the breakpoint.
  useEffect(() => {
    if (isMobile) toggleSidebar(false);
  }, [isMobile, toggleSidebar]);

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar />

      {sidebarOpen && isMobile ? (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-[45] bg-ov"
          onClick={() => toggleSidebar(false)}
        />
      ) : null}

      <main
        className={cn(
          'relative flex min-w-0 flex-1 flex-col bg-bg',
          dragging && 'drag-over',
        )}
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          void addFiles(e.dataTransfer.files);
        }}
      >
        <TopBar
          sysPanelOpen={sysPanelOpen}
          onToggleSysPanel={() => setSysPanelOpen((v) => !v)}
        />

        {sysPanelOpen ? <SystemPanel /> : null}

        <div
          ref={chatRef}
          className="flex flex-1 scroll-smooth flex-col overflow-y-auto"
        >
          {hasMessages ? (
            <MessageList conv={conv!} scrollRef={chatRef} />
          ) : (
            <Welcome />
          )}
        </div>

        <Composer />
      </main>

      <Toasts />
    </div>
  );
}
