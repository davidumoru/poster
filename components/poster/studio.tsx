"use client";

import * as React from "react";
import {
  CheckIcon,
  DownloadSimpleIcon,
  PauseIcon,
  PlayIcon,
  SparkleIcon,
} from "@phosphor-icons/react";

import { Controls } from "@/components/poster/controls";
import { Stage } from "@/components/poster/stage";
import { useSheetRenderer } from "@/components/poster/use-sheet-renderer";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { extractPalette } from "@/lib/poster/color";
import {
  COVER_VARIANTS,
  DEFAULT_SPEC,
  FIELD_DEFAULTS,
  FIELD_VARIANTS,
  POSTER_DEFAULTS,
  POSTER_VARIANTS,
  randomSeed,
} from "@/lib/poster/defaults";
import { DEFAULT_PALETTE, PALETTES } from "@/lib/poster/palettes";
import { exportSheet, fileNameFor, sheetFor } from "@/lib/poster/render";
import type {
  Copy,
  CoverVariant,
  Family,
  FieldVariant,
  Palette,
  PosterSpec,
  PosterVariant,
} from "@/lib/poster/types";

function pick<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)];
}

const subscribe = () => () => {};

function useIsMac() {
  return React.useSyncExternalStore(
    subscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => true,
  );
}

function Swap({ on, a, b }: { on: boolean; a: React.ReactNode; b: React.ReactNode }) {
  const layer =
    "col-start-1 row-start-1 flex transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none data-off:scale-25 data-off:opacity-0 data-off:blur-[4px]";
  return (
    <span data-icon="inline-start" className="grid">
      <span data-off={on ? "" : undefined} className={layer}>
        {a}
      </span>
      <span data-off={on ? undefined : ""} className={layer}>
        {b}
      </span>
    </span>
  );
}

function keepsPalette(spec: PosterSpec) {
  return Boolean(spec.sourceName) && spec.palette.name === spec.sourceName;
}

export function Studio() {
  const [spec, setSpec] = React.useState<PosterSpec>(DEFAULT_SPEC);
  const [source, setSource] = React.useState<HTMLImageElement | null>(null);
  const [sourceUrl, setSourceUrl] = React.useState<string | null>(null);
  const [animated, setAnimated] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const isMac = useIsMac();

  const { canvasRef, timeRef } = useSheetRenderer({
    spec,
    source,
    animated,
  });

  const sheet = sheetFor(spec);
  const variantLabel =
    spec.family === "cover"
      ? COVER_VARIANTS.find((item) => item.id === spec.coverVariant)?.label
      : POSTER_VARIANTS.find((item) => item.id === spec.posterVariant)?.label;

  const patch = React.useCallback((next: Partial<PosterSpec>) => {
    setSpec((current) => ({ ...current, ...next }));
  }, []);

  const applyFamily = React.useCallback((family: Family) => {
    setSpec((current) => ({
      ...current,
      family,
      ...(family === "poster"
        ? POSTER_DEFAULTS
        : FIELD_DEFAULTS[current.fieldVariant]),
    }));
  }, []);

  const applyFieldVariant = React.useCallback((fieldVariant: FieldVariant) => {
    setSpec((current) => ({
      ...current,
      family: "cover",
      fieldVariant,
      ...FIELD_DEFAULTS[fieldVariant],
    }));
  }, []);

  const loadFile = React.useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const name = file.name.replace(/\.[^.]+$/, "");
        const palette = extractPalette(image, name, DEFAULT_PALETTE);
        setSource(image);
        setSourceUrl(image.src);
        setSpec((current) => ({
          ...current,
          palette,
          sourceName: name,
          bands: Math.max(4, Math.min(9, palette.colors.length)),
        }));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }, []);

  const clearSource = React.useCallback(() => {
    setSource(null);
    setSourceUrl(null);
    setSpec((current) => ({
      ...current,
      sourceName: "",
      palette: DEFAULT_SPEC.palette,
    }));
  }, []);

  const extractFromSource = React.useCallback(() => {
    if (!source) return;
    setSpec((current) => ({
      ...current,
      palette: extractPalette(source, current.sourceName, DEFAULT_PALETTE),
    }));
  }, [source]);

  const shuffleAll = React.useCallback(() => {
    setSpec((current) => {
      if (current.family === "cover") {
        const fieldVariant = pick(FIELD_VARIANTS).id;
        return {
          ...current,
          fieldVariant,
          coverVariant: pick(COVER_VARIANTS).id,
          seed: randomSeed(),
          palette: keepsPalette(current) ? current.palette : pick(PALETTES),
          ...FIELD_DEFAULTS[fieldVariant],
        };
      }

      return {
        ...current,
        posterVariant: pick(POSTER_VARIANTS).id,
        seed: randomSeed(),
        palette: keepsPalette(current) ? current.palette : pick(PALETTES),
      };
    });
  }, []);

  const download = React.useCallback(async () => {
    setExporting(true);
    // Let the spinner paint before the export pass blocks the main thread.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);

    try {
      const blob = await exportSheet(spec, {
        source,
        time: timeRef.current,
        scale: 2,
        resolution: 900,
      });
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileNameFor(spec);
      link.click();
      URL.revokeObjectURL(url);
      setSaved(true);
    } finally {
      setExporting(false);
    }
  }, [spec, source, timeRef]);

  React.useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [saved]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!exporting) void download();
      }
    };
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea")) return;
      const file = [...(event.clipboardData?.files ?? [])].find((item) =>
        item.type.startsWith("image/"),
      );
      if (file) loadFile(file);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [download, exporting, loadFile]);

  const hasImage = (event: React.DragEvent) =>
    [...event.dataTransfer.items].some(
      (item) => item.kind === "file" && item.type.startsWith("image/"),
    );

  return (
    <div className="flex min-h-dvh flex-col gap-2 bg-muted p-2 lg:h-dvh lg:flex-row">
      <main
        className="relative flex min-h-[70dvh] min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-background lg:min-h-0"
        onDragOver={(event) => {
          if (!hasImage(event)) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = [...event.dataTransfer.files].find((item) =>
            item.type.startsWith("image/"),
          );
          if (file) loadFile(file);
        }}
      >
        <header className="flex h-12 shrink-0 items-center gap-3 px-4">
          <h1 className="font-semibold tracking-tight">Poster</h1>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="-mr-2 ml-auto"
                  aria-label={animated ? "Pause motion" : "Play motion"}
                  onClick={() => setAnimated((value) => !value)}
                />
              }
            >
              <Swap on={animated} a={<PlayIcon />} b={<PauseIcon />} />
            </TooltipTrigger>
            <TooltipContent>
              {animated ? "Pause motion" : "Play motion"}
            </TooltipContent>
          </Tooltip>
        </header>

        <Stage
          canvasRef={canvasRef}
          label={`${variantLabel} sheet, seed ${spec.seed}`}
          dragging={dragging}
        />

        <dl className="pointer-events-none absolute bottom-3 left-3 flex h-8 items-center gap-2.5 rounded-lg border bg-background px-2.5 font-mono text-xs shadow-xs">
          {[
            ["Layout", variantLabel],
            ["Size", `${sheet.width} × ${sheet.height}`],
            ["Seed", `#${spec.seed}`],
          ].map(([name, value], index) => (
            <React.Fragment key={name}>
              {index > 0 && <span aria-hidden className="h-4 w-px bg-border" />}
              <div className="flex">
                <dt className="sr-only">{name}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            </React.Fragment>
          ))}
        </dl>
      </main>

      <aside className="flex w-full shrink-0 flex-col lg:w-90">
        <div className="flex flex-1 flex-col lg:min-h-0 lg:overflow-y-auto">
          <Controls
            spec={spec}
            sourceUrl={sourceUrl}
            onFamily={applyFamily}
            onFieldVariant={applyFieldVariant}
            onCoverVariant={(coverVariant: CoverVariant) =>
              patch({ coverVariant })
            }
            onPosterVariant={(posterVariant: PosterVariant) =>
              patch({ posterVariant })
            }
            onNumber={(key, value) => patch({ [key]: value })}
            onPalette={(palette: Palette) => patch({ palette })}
            onSeed={(seed) => patch({ seed })}
            onShuffleSeed={() => patch({ seed: randomSeed() })}
            onFile={loadFile}
            onClearSource={clearSource}
            onExtractFromSource={extractFromSource}
              onCopy={(key: keyof Copy, value: string) =>
                setSpec((current) => ({
                  ...current,
                  copy: { ...current.copy, [key]: value },
                }))
              }
          />
        </div>
        <div className="sticky bottom-0 flex gap-2 border-t bg-muted px-5 pt-4 pb-3">
          <Button variant="outline" className="flex-1" onClick={shuffleAll}>
            <SparkleIcon data-icon="inline-start" />
            Shuffle
          </Button>
          <Button
            className="flex-1"
            onClick={download}
            disabled={exporting}
            aria-keyshortcuts={isMac ? "Meta+S" : "Control+S"}
          >
            {exporting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Swap on={saved} a={<DownloadSimpleIcon />} b={<CheckIcon weight="bold" />} />
            )}
            {saved ? "Saved" : "Export"}
            <kbd
              aria-hidden
              className="ml-0.5 rounded-[4px] bg-current/15 px-1 py-px font-sans text-[11px] tabular-nums opacity-80"
            >
              {isMac ? "⌘S" : "Ctrl S"}
            </kbd>
          </Button>
          <span role="status" className="sr-only">
            {saved ? "Poster saved" : ""}
          </span>
        </div>
      </aside>
    </div>
  );
}
