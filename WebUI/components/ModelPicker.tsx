'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Cpu, Eye } from 'lucide-react';

import { StarMarkGradient } from '@/components/BrandMark';
import { cn } from '@/lib/cn';
import { formatBytesToGB } from '@/lib/format';
import { useChatStore } from '@/lib/store';

export function ModelPicker() {
  const models = useChatStore((s) => s.models);
  const model = useChatStore((s) => s.model);
  const engineChecked = useChatStore((s) => s.engineChecked);
  const engineOffline = useChatStore((s) => s.engineOffline);
  const selectModel = useChatStore((s) => s.selectModel);
  const isVision = useChatStore((s) => s.isVision);

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: globalThis.MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [open]);

  const label = !engineChecked
    ? 'Loading...'
    : engineOffline
      ? 'Engine Offline'
      : models.length === 0
        ? 'No models installed'
        : model;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Select model"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="flex items-center gap-1.5 rounded-pill border border-bd bg-bg3 py-[5px] pr-[11px] pl-2 text-xs font-medium text-t2 transition-colors duration-150 hover:border-bd2 hover:bg-bgh hover:text-t1"
      >
        <StarMarkGradient id="model-mark-gradient" className="h-[13px] w-[13px] shrink-0" />
        <span>{label}</span>
        <ChevronDown
          size={9}
          className={cn('ml-0.5 text-t3 transition-transform duration-200', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div className="absolute bottom-[calc(100%+8px)] left-0 z-[200] max-h-80 min-w-[250px] animate-menu-pop overflow-y-auto rounded-2xl border border-bd bg-bg3 p-1.5 shadow-pop">
          {!engineChecked ? (
            <div className="p-4 text-center text-xs text-t3">Connecting to Engine...</div>
          ) : engineOffline ? (
            <div className="p-4 text-center text-xs text-danger">Engine Offline</div>
          ) : models.length === 0 ? (
            <div className="p-4 text-center text-xs text-t3">No models installed</div>
          ) : (
            models.map((m) => {
              const selected = m.name === model;
              const vision = isVision(m.name);
              return (
                <div
                  key={m.name}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectModel(m.name);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2.5 transition-colors duration-150 hover:bg-bgh',
                    selected && 'bg-bga',
                  )}
                >
                  <div className="brand-gradient flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white">
                    {vision ? <Eye size={13} /> : <Cpu size={13} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-t1">{m.name}</div>
                    <div className="mt-px text-[11px] text-t3">
                      {formatBytesToGB(m.size)}
                    </div>
                  </div>
                  <Check
                    size={12}
                    className={cn('text-grad1', selected ? 'opacity-100' : 'opacity-0')}
                  />
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
