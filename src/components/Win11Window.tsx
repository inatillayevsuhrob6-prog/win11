import { Minus, Square, Copy, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

export interface WindowBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SnapPreset = 'left-half' | 'right-half' | 'left-wide' | 'right-narrow';

interface Win11WindowProps {
  id: string;
  title: string;
  icon: ReactNode;
  bounds: WindowBounds;
  zIndex: number;
  active: boolean;
  maximized: boolean;
  onFocus: () => void;
  onMove: (x: number, y: number) => void;
  onSnap: (preset: SnapPreset) => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function Win11Window({
  title,
  icon,
  bounds,
  zIndex,
  active,
  maximized,
  onFocus,
  onMove,
  onSnap,
  onMinimize,
  onToggleMaximize,
  onClose,
  children,
}: Win11WindowProps) {
  const [snapMenuOpen, setSnapMenuOpen] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (maximized || (e.target as HTMLElement).closest('button')) return;
    onFocus();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: bounds.x,
      origY: bounds.y,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handleTitlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(-240, Math.min(window.innerWidth - 180, dragRef.current.origX + dx));
    const nextY = Math.max(8, Math.min(window.innerHeight - 96, dragRef.current.origY + dy));
    onMove(nextX, nextY);
  };

  const handleTitlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released.
    }
  };

  const style = maximized
    ? {
        top: 0,
        left: 0,
        width: '100%',
        height: 'calc(100vh - 48px)',
        zIndex,
      }
    : {
        top: bounds.y,
        left: bounds.x,
        width: `min(${bounds.w}px, calc(100vw - 16px))`,
        height: `min(${bounds.h}px, calc(100vh - 68px))`,
        zIndex,
      };

  return (
    <section
      onMouseDown={onFocus}
      style={style}
      className={`fixed flex flex-col overflow-hidden bg-[var(--bg-canvas)]/95 backdrop-blur-xl transition-shadow duration-150 ${
        maximized
          ? 'rounded-none border-b border-[var(--border-hairline)]'
          : 'rounded-xl border border-[var(--border-strong)]/80'
      } ${
        active
          ? 'shadow-[0_24px_64px_rgba(0,0,0,0.48)] ring-1 ring-white/10'
          : 'shadow-[0_14px_36px_rgba(0,0,0,0.3)] opacity-[0.97]'
      }`}
      aria-label={title}
    >
      {/* Windows 11 Title Bar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onPointerMove={handleTitlePointerMove}
        onPointerUp={handleTitlePointerUp}
        onDoubleClick={onToggleMaximize}
        className="h-10 px-3 flex items-center justify-between gap-3 bg-[var(--bg-surface)]/92 border-b border-[var(--border-hairline)] select-none shrink-0 cursor-grab active:cursor-grabbing relative"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[var(--accent)] shrink-0 flex items-center">{icon}</span>
          <span className="text-xs font-medium text-[var(--text-primary)] truncate">{title}</span>
        </div>

        <div className="flex items-center shrink-0 -mr-1">
          <button
            type="button"
            onClick={onMinimize}
            className="h-8 w-10 inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            aria-label={`Minimize ${title}`}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <div
            className="relative"
            onMouseEnter={() => setSnapMenuOpen(true)}
            onMouseLeave={() => setSnapMenuOpen(false)}
          >
            <button
              type="button"
              onClick={onToggleMaximize}
              className="h-8 w-10 inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label={maximized ? `Restore ${title}` : `Maximize ${title}`}
              title="Maximize or hover for Snap Layouts"
            >
              {maximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
            </button>

            {snapMenuOpen && (
              <div className="absolute right-0 top-8 z-50 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-xl shadow-2xl p-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSnap('left-half');
                    setSnapMenuOpen(false);
                  }}
                  className="grid grid-cols-2 gap-0.5 w-14 h-9 p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                  title="Snap Left Half"
                  aria-label="Snap Left Half"
                >
                  <span className="bg-[var(--accent)] rounded-sm" />
                  <span className="bg-[var(--bg-elevated)] rounded-sm" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSnap('right-half');
                    setSnapMenuOpen(false);
                  }}
                  className="grid grid-cols-2 gap-0.5 w-14 h-9 p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                  title="Snap Right Half"
                  aria-label="Snap Right Half"
                >
                  <span className="bg-[var(--bg-elevated)] rounded-sm" />
                  <span className="bg-[var(--accent)] rounded-sm" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSnap('left-wide');
                    setSnapMenuOpen(false);
                  }}
                  className="grid grid-cols-3 gap-0.5 w-14 h-9 p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                  title="Snap Left Two-Thirds"
                  aria-label="Snap Left Two-Thirds"
                >
                  <span className="col-span-2 bg-[var(--accent)] rounded-sm" />
                  <span className="bg-[var(--bg-elevated)] rounded-sm" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSnap('right-narrow');
                    setSnapMenuOpen(false);
                  }}
                  className="grid grid-cols-3 gap-0.5 w-14 h-9 p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)] cursor-pointer"
                  title="Snap Right One-Third"
                  aria-label="Snap Right One-Third"
                >
                  <span className="col-span-2 bg-[var(--bg-elevated)] rounded-sm" />
                  <span className="bg-[var(--accent)] rounded-sm" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 w-10 inline-flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[#c42b1c] hover:text-white transition-colors cursor-pointer"
            aria-label={`Close ${title}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content Viewport */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 bg-[var(--bg-canvas)]">
        {children}
      </div>
    </section>
  );
}
