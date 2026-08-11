'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Paperclip, Square } from 'lucide-react';

import { AttachmentBar } from '@/components/AttachmentBar';
import { ModelPicker } from '@/components/ModelPicker';
import { VisionWarning } from '@/components/VisionWarning';
import { cn } from '@/lib/cn';
import { useChatStore } from '@/lib/store';

const MAX_TEXTAREA_PX = 200;

export function Composer() {
  const streaming = useChatStore((s) => s.streaming);
  const engineReady = useChatStore((s) => s.engineReady);
  const model = useChatStore((s) => s.model);
  const attachments = useChatStore((s) => s.attachments);
  const temperature = useChatStore((s) => s.temperature);
  const send = useChatStore((s) => s.send);
  const stopStream = useChatStore((s) => s.stopStream);
  const addFiles = useChatStore((s) => s.addFiles);
  const setTemperature = useChatStore((s) => s.setTemperature);

  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasContent = text.trim().length > 0 || attachments.length > 0;
  const canSend = hasContent && engineReady && !!model;

  // Grow with content up to the cap, then scroll internally.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_PX)}px`;
  }, [text]);

  // Hand focus back once a response finishes.
  useEffect(() => {
    if (!streaming) {
      const id = setTimeout(() => textareaRef.current?.focus(), 100);
      return () => clearTimeout(id);
    }
  }, [streaming]);

  function submit() {
    if (streaming || !canSend) return;
    const payload = text;
    setText('');
    void send(payload);
  }

  return (
    <div className="flex shrink-0 flex-col items-center px-5 pt-2 pb-[18px] max-md:px-3 max-md:pt-1.5 max-md:pb-3.5">
      <VisionWarning />

      <div
        className={cn(
          'relative flex w-full max-w-[740px] flex-col rounded-[22px] border bg-bg-inp transition-[border-color,box-shadow] duration-200 focus-within:border-bd2 focus-within:shadow-input',
          hasContent ? 'border-bd2 shadow-input' : 'border-bd',
        )}
      >
        <AttachmentBar />

        {/* Model selector row — inside the input box, at the top */}
        <div className="flex items-center gap-1.5 px-3.5 pt-2.5">
          <ModelPicker />

          <div className="ml-auto flex items-center gap-[5px]">
            <label htmlFor="temp-input" className="text-[11px] font-medium text-t3">
              Temp
            </label>
            <input
              id="temp-input"
              type="number"
              min={0}
              max={2}
              step={0.1}
              value={temperature}
              onChange={(e) => {
                const next = Number(e.target.value);
                setTemperature(Number.isFinite(next) ? next : 0.7);
              }}
              className="w-[54px] rounded-md border border-bd bg-bg3 px-1.5 py-[3px] text-center text-xs text-t1 outline-none focus:border-bd2"
            />
          </div>
        </div>

        {/* Textarea + actions */}
        <div className="flex items-end py-1.5 pr-2 pb-2 pl-4">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            aria-label="Message input"
            placeholder="Ask anything..."
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
              if (e.key === 'Escape' && streaming) stopStream();
            }}
            className="max-h-[200px] flex-1 resize-none border-none bg-transparent px-1 py-1.5 text-[15px] leading-[1.55] text-t1 outline-none placeholder:text-t3"
          />

          <div className="flex shrink-0 items-center gap-[3px]">
            <button
              type="button"
              aria-label="Attach file"
              title="Upload image or PDF"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center rounded-full p-2 text-t3 transition-colors duration-150 hover:bg-bgh hover:text-t1"
            >
              <Paperclip size={15} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept="image/*,.pdf,application/pdf,.txt,.md"
              onChange={async (e) => {
                await addFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {streaming ? (
              <button
                type="button"
                aria-label="Stop generating"
                onClick={stopStream}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-t1 text-[13px] text-bg transition-opacity hover:opacity-85"
              >
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Send message"
                disabled={!canSend}
                onClick={submit}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full text-sm transition-[background,transform] duration-200',
                  canSend
                    ? 'bg-t1 text-bg hover:scale-105 active:scale-95'
                    : 'bg-bd text-bg',
                )}
              >
                <ArrowUp size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2 max-w-[740px] text-center text-[11.5px] text-t3">
        Responses are generated locally. May contain inaccuracies.
      </p>
    </div>
  );
}
