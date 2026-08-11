'use client';

import { cn } from '@/lib/cn';
import { useChatStore } from '@/lib/store';

function StatBar({
  label,
  percent,
  barClass,
}: {
  label: string;
  percent: number | null;
  barClass: string;
}) {
  const value = percent ?? 0;
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className="flex items-center gap-[5px] text-[11px] font-medium text-t3">
      <span className="text-[10px] text-t3">{label}</span>
      <div className="h-[3px] w-7 overflow-hidden rounded-sm bg-bd">
        <div
          className={cn('h-full origin-left rounded-sm transition-transform duration-600', barClass)}
          style={{ transform: `scaleX(${clamped / 100})` }}
        />
      </div>
      <span
        className={cn(
          'min-w-7 text-[11px] font-semibold',
          value >= 90 ? 'text-danger' : value >= 70 ? 'text-warn' : '',
        )}
      >
        {percent === null ? '--%' : `${percent}%`}
      </span>
    </div>
  );
}

export function HardwareStats() {
  const hw = useChatStore((s) => s.hw);

  return (
    <div className="hidden items-center gap-3.5 rounded-pill border border-bd bg-bg3 px-3 py-[5px] md:flex">
      <StatBar label="CPU" percent={hw.cpu} barClass="bg-grad1" />
      <StatBar label="RAM" percent={hw.ram} barClass="bg-grad2" />
    </div>
  );
}
