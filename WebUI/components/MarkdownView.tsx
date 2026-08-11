'use client';

import type { MouseEvent } from 'react';

import { cn } from '@/lib/cn';
import { CHECK_ICON, COPY_BUTTON_LABEL } from '@/lib/markdown';

/**
 * Renders the HTML produced by marked/highlight.js. Copy buttons inside code
 * blocks are part of that generated HTML, so they're handled by delegation
 * rather than as React elements.
 */
export function MarkdownView({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  function handleClick(e: MouseEvent<HTMLDivElement>) {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>(
      '[data-copy-code]',
    );
    if (!button) return;

    const code = button.closest('.cblk')?.querySelector('code')?.textContent ?? '';
    void navigator.clipboard.writeText(code).then(() => {
      button.innerHTML = `${CHECK_ICON} Copied`;
      setTimeout(() => {
        button.innerHTML = COPY_BUTTON_LABEL;
      }, 2000);
    });
  }

  return (
    <div
      className={cn('md', className)}
      onClick={handleClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
