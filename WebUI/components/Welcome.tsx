'use client';

import { Code, Lightbulb, PenTool, Plane } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { StarMark } from '@/components/BrandMark';
import { useChatStore } from '@/lib/store';

const SUGGESTIONS: {
  prompt: string;
  icon: LucideIcon;
  tint: string;
}[] = [
  {
    prompt: 'Help me write a professional email to reschedule a meeting',
    icon: PenTool,
    tint: 'bg-[rgba(66,133,244,0.12)] text-[#4285f4]',
  },
  {
    prompt: 'Explain quantum computing in simple terms',
    icon: Lightbulb,
    tint: 'bg-[rgba(155,114,203,0.12)] text-[#9b72cb]',
  },
  {
    prompt: 'Write a Python function to find prime numbers',
    icon: Code,
    tint: 'bg-[rgba(52,168,124,0.12)] text-[#34a87c]',
  },
  {
    prompt: 'Plan a 7-day trip to Tokyo, Japan',
    icon: Plane,
    tint: 'bg-[rgba(234,134,59,0.12)] text-[#ea863b]',
  },
];

export function Welcome() {
  const send = useChatStore((s) => s.send);

  return (
    <div className="flex flex-1 animate-welcome-fade flex-col items-center justify-center px-6 pt-10 pb-5">
      {/* Animated logo mark */}
      <div className="relative mb-[18px] h-15 w-15">
        <div className="ring-gradient absolute inset-0 animate-ring-pulse rounded-full" />
        <div className="brand-gradient absolute inset-2 flex animate-inner-pulse items-center justify-center rounded-full">
          <StarMark className="h-5 w-5" />
        </div>
      </div>

      <div className="hello-gradient mb-2 animate-shimmer text-[38px] font-bold tracking-[-1px] max-md:text-3xl">
        Hello
      </div>
      <div className="mb-9 text-base font-normal text-t2">
        What can I help you with today?
      </div>

      <div className="grid w-full max-w-[600px] grid-cols-2 gap-2.5 max-md:grid-cols-1">
        {SUGGESTIONS.map(({ prompt, icon: Icon, tint }) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void send(prompt)}
            className="flex items-center gap-3 rounded-[14px] border border-bd bg-bg2 px-4 py-3.5 text-left transition-[background,border-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-bd2 hover:bg-bgh hover:shadow-float"
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${tint}`}
            >
              <Icon size={14} />
            </div>
            <div className="text-[13px] leading-[1.45] text-t2">{prompt}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
