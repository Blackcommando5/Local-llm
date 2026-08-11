import { cn } from '@/lib/cn';

const STAR_PATH =
  'M12 2L14.09 8.26L21 9.27L16 14.14L17.18 21.02L12 17.77L6.82 21.02L8 14.14L3 9.27L9.91 8.26L12 2Z';

/** The star mark, drawn in a flat fill (used on gradient backgrounds). */
export function StarMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={STAR_PATH} fill="white" />
    </svg>
  );
}

/**
 * The star mark filled with the brand gradient itself, for use on flat
 * backgrounds (the model button). The gradient id must stay unique per render
 * target, hence the required `id` prop.
 */
export function StarMarkGradient({
  id,
  className,
}: {
  id: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--grad1)" />
          <stop offset="50%" stopColor="var(--grad2)" />
          <stop offset="100%" stopColor="var(--grad3)" />
        </linearGradient>
      </defs>
      <path d={STAR_PATH} fill={`url(#${id})`} />
    </svg>
  );
}

/** Rounded-square brand tile with the star inside. */
export function BrandTile({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'brand-gradient flex shrink-0 items-center justify-center rounded-lg',
        className,
      )}
    >
      <StarMark className="h-3.5 w-3.5" />
    </div>
  );
}
