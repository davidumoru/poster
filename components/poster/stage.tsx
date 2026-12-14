"use client";

import * as React from "react";

type StageProps = {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  label: string;
  dragging: boolean;
};

export function Stage({ canvasRef, label, dragging }: StageProps) {
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center px-6 pb-16 md:px-12">
      <canvas
        ref={canvasRef}
        aria-label={label}
        role="img"
        className="max-h-[calc(100dvh-9rem)] max-w-full rounded-[10px] outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
      />
      <div
        aria-hidden
        data-active={dragging ? "" : undefined}
        className="pointer-events-none absolute inset-3 flex scale-[0.99] items-center justify-center rounded-lg border-2 border-dashed border-foreground/25 bg-background/75 font-medium opacity-0 backdrop-blur-sm transition-[opacity,scale] duration-150 ease-out data-active:scale-100 data-active:opacity-100 motion-reduce:transition-none"
      >
        Drop to use its colours
      </div>
    </div>
  );
}
