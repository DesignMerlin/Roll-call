/**
 * Drag-and-drop file upload, styled to match shadcn/ui.
 * Click, drop, or press Enter/Space to choose a file. Files never leave the
 * popup: `onFile` just receives the File object.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileSheetIcon, LoaderIcon, UploadIcon, XIcon } from '@/components/icons/animated';
import { cn } from '@/lib/utils';

export interface DropzoneFile {
  name: string;
  /** Short description shown under the name, e.g. "212 contacts with numbers". */
  detail?: string;
}

interface Props {
  /** File extensions without dots, e.g. ['csv', 'vcf']. */
  accept: string[];
  maxSizeMb?: number;
  file: DropzoneFile | null;
  busy?: boolean;
  error?: string | null;
  title?: string;
  hint?: string;
  onFile: (file: File) => void;
  onRemove: () => void;
}

export function FileDropzone({
  accept,
  maxSizeMb = 10,
  file,
  busy,
  error,
  title = 'Drop a file here, or click to browse',
  hint,
  onFile,
  onRemove,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const shownError = localError ?? error ?? null;

  const take = useCallback(
    (f: File | undefined) => {
      if (!f) return;
      const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
      if (!accept.includes(ext)) return setLocalError(`Use a ${listOf(accept.map((a) => `.${a}`))} file.`);
      if (f.size > maxSizeMb * 1024 * 1024) return setLocalError(`That file is over ${maxSizeMb} MB.`);
      setLocalError(null);
      onFile(f);
    },
    [accept, maxSizeMb, onFile],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    take(e.dataTransfer.files?.[0]);
  };
  const open = () => input.current?.click();
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open();
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={input}
        id={id}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={accept.map((a) => `.${a}`).join(',')}
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <AnimatePresence mode="wait" initial={false}>
        {file ? (
          <motion.div
            key="file"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="flex items-center gap-3 rounded-lg border bg-card p-2.5 pr-1.5"
          >
            <div className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
              <FileSheetIcon active size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium">{file.name}</div>
              {file.detail && <div className="text-xs text-muted-foreground">{file.detail}</div>}
            </div>
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={open}>
              Replace
            </Button>
            <RemoveButton onClick={onRemove} />
          </motion.div>
        ) : (
          <motion.div
            key="zone"
            role="button"
            tabIndex={0}
            aria-label={title}
            aria-describedby={`${id}-hint`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, scale: dragging ? 1.01 : 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            onClick={open}
            onKeyDown={onKey}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onDragEnter={(e) => (e.preventDefault(), setDragging(true))}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
            }}
            onDrop={onDrop}
            className={cn(
              'flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors outline-none',
              'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40',
              dragging ? 'border-primary bg-accent' : 'border-input bg-muted/40 hover:border-primary/50 hover:bg-accent/50',
              shownError && 'border-destructive/60',
            )}
          >
            <div
              className={cn(
                'grid size-10 place-items-center rounded-full transition-colors',
                dragging ? 'bg-primary text-primary-foreground' : 'bg-background text-primary shadow-xs',
              )}
            >
              {busy ? <LoaderIcon size={18} /> : <UploadIcon size={18} active={hover} loop={dragging} />}
            </div>
            <div className="text-[13px] font-medium">{dragging ? 'Drop to import' : title}</div>
            <div id={`${id}-hint`} className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground">
              {accept.map((a) => (
                <Badge key={a} variant="secondary" className="h-5 px-1.5 font-mono text-[10px] uppercase">
                  .{a}
                </Badge>
              ))}
              {hint && <span>{hint}</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {shownError && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="text-xs text-destructive"
          >
            {shownError}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="size-7 text-muted-foreground"
      aria-label="Remove file"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <XIcon active={hover} size={14} />
    </Button>
  );
}

/** ['.a', '.b', '.c'] → ".a, .b or .c" */
function listOf(items: string[]) {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}
