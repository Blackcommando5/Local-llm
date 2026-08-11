'use client';

import type { LogMode } from '@/lib/types';
import { useChatStore } from '@/lib/store';

export function SystemPanel() {
  const draftSys = useChatStore((s) => s.draftSys);
  const logMode = useChatStore((s) => s.logMode);
  const setDraftSys = useChatStore((s) => s.setDraftSys);
  const setLogMode = useChatStore((s) => s.setLogMode);
  const saveGlobalPrompt = useChatStore((s) => s.saveGlobalPrompt);
  const clearGlobalPrompt = useChatStore((s) => s.clearGlobalPrompt);

  return (
    <div className="flex animate-slide-down flex-col gap-3 border-b border-bd bg-bg2 px-5 py-3.5">
      <div className="flex flex-col gap-[7px]">
        <label
          htmlFor="sys-prompt"
          className="text-[12.5px] font-semibold tracking-[0.01em] text-t2"
        >
          System Instructions
        </label>
        <textarea
          id="sys-prompt"
          value={draftSys}
          onChange={(e) => setDraftSys(e.target.value)}
          placeholder="Add context or instructions for this conversation..."
          className="h-16 resize-none rounded-token border border-bd bg-bg px-3.5 py-2.5 text-[13.5px] text-t1 outline-none transition-[border-color,box-shadow] focus:border-bd2 focus:shadow-[0_0_0_3px_rgba(66,133,244,0.12)]"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void saveGlobalPrompt()}
          className="rounded-pill bg-[rgba(66,133,244,0.15)] px-4 py-1.5 text-xs font-medium text-[#4285f4] transition-colors hover:bg-[rgba(66,133,244,0.25)]"
        >
          Set as Default
        </button>
        <button
          type="button"
          onClick={() => void clearGlobalPrompt()}
          className="rounded-pill border border-bd bg-transparent px-4 py-1.5 text-xs font-medium text-t2 transition-colors hover:bg-bgh hover:text-t1"
        >
          Clear
        </button>
      </div>

      <hr className="my-0.5 border-0 border-t border-bd opacity-90" />

      <div className="flex flex-col gap-[7px]">
        <label
          htmlFor="log-mode-select"
          className="text-[12.5px] font-semibold tracking-[0.01em] text-t2"
        >
          Logging
        </label>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            id="log-mode-select"
            value={logMode}
            onChange={(e) => void setLogMode(e.target.value as LogMode)}
            className="min-w-[180px] rounded-token border border-bd bg-bg px-2.5 py-[7px] text-[12.5px] text-t1 outline-none focus:border-bd2 focus:shadow-[0_0_0_3px_rgba(66,133,244,0.12)]"
          >
            <option value="errors_only">Errors only (Recommended)</option>
            <option value="all">Everything (Verbose)</option>
          </select>
          <span className="text-[11px] text-t3">
            Saved per device. Reduce disk writes by using errors only.
          </span>
        </div>
      </div>
    </div>
  );
}
