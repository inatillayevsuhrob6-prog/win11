import {
  Search,
  Power,
  Play,
  RotateCw,
  Square,
  Folder,
  AppWindow,
  ListChecks,
  FolderSync,
  Settings,
  Package,
  HelpCircle,
  Download,
  FileCode2,
  User,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { VmRuntimeState } from '../../shared/types.ts';
import {
  ChromeBrandIcon,
  EdgeBrandIcon,
  GamesBrandIcon,
  StoreBrandIcon,
  TelegramBrandIcon,
  VSCodeBrandIcon,
  Win11VmIcon,
} from './Icons.tsx';

export type DesktopWindowId =
  | 'explorer'
  | 'control'
  | 'wizard'
  | 'apps'
  | 'shared'
  | 'settings'
  | 'bundle'
  | 'help';

interface Win11StartMenuProps {
  vmState: VmRuntimeState;
  onOpenWindow: (id: DesktopWindowId) => void;
  onOpenAppLauncher: (appId: string) => void;
  onDownloadInstallSh: () => void;
  onDownloadBundle: () => void;
  onStartVm: () => void;
  onStopVm: () => void;
  onRestartVm: () => void;
  onCloseMenu: () => void;
}

type PinnedItem =
  | { kind: 'window'; id: DesktopWindowId; label: string; icon: ReactNode }
  | { kind: 'app'; appId: string; label: string; icon: ReactNode };

const PINNED_ITEMS: PinnedItem[] = [
  { kind: 'app', appId: 'ms-edge', label: 'Edge', icon: <EdgeBrandIcon className="h-6 w-6" /> },
  { kind: 'app', appId: 'google-chrome', label: 'Chrome', icon: <ChromeBrandIcon className="h-6 w-6" /> },
  { kind: 'app', appId: 'ms-store', label: 'Microsoft Store', icon: <StoreBrandIcon className="h-6 w-6" /> },
  { kind: 'window', id: 'settings', label: 'Settings', icon: <Settings className="h-6 w-6 text-[#94a3b8]" /> },
  { kind: 'window', id: 'explorer', label: 'File Explorer', icon: <Folder className="h-6 w-6 text-[#f59e0b]" /> },
  { kind: 'app', appId: 'telegram-win', label: 'Telegram', icon: <TelegramBrandIcon className="h-6 w-6" /> },
  { kind: 'app', appId: 'steam-win', label: 'Steam', icon: <GamesBrandIcon className="h-6 w-6" /> },
  { kind: 'app', appId: 'vscode', label: 'VS Code', icon: <VSCodeBrandIcon className="h-6 w-6" /> },
  { kind: 'window', id: 'control', label: 'WinShell VM', icon: <Win11VmIcon className="h-6 w-6" /> },
  { kind: 'window', id: 'apps', label: 'App Center', icon: <AppWindow className="h-6 w-6 text-[#4f8bff]" /> },
  { kind: 'window', id: 'shared', label: 'Shared Files', icon: <FolderSync className="h-6 w-6 text-[#a78bfa]" /> },
  { kind: 'window', id: 'wizard', label: 'Setup Wizard', icon: <ListChecks className="h-6 w-6 text-[#22c55e]" /> },
  { kind: 'window', id: 'bundle', label: 'Ubuntu Bundle', icon: <Package className="h-6 w-6 text-[#60a5fa]" /> },
  { kind: 'window', id: 'help', label: 'Help & Security', icon: <HelpCircle className="h-6 w-6 text-[#fbbf24]" /> },
  { kind: 'app', appId: 'epic-games', label: 'Epic Games', icon: <GamesBrandIcon className="h-6 w-6" /> },
  { kind: 'app', appId: 'adobe-cc', label: 'Creative Cloud', icon: <AppWindow className="h-6 w-6 text-[#ef4444]" /> },
];

export function Win11StartMenu({
  vmState,
  onOpenWindow,
  onOpenAppLauncher,
  onDownloadInstallSh,
  onDownloadBundle,
  onStartVm,
  onStopVm,
  onRestartVm,
  onCloseMenu,
}: Win11StartMenuProps) {
  const [query, setQuery] = useState('');
  const [powerOpen, setPowerOpen] = useState(false);

  const normalized = query.trim().toLowerCase();
  const visibleItems = PINNED_ITEMS.filter(
    (item) => !normalized || item.label.toLowerCase().includes(normalized)
  );

  return (
    <div
      className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 w-[min(600px,calc(100vw-20px))] rounded-2xl border border-[var(--border-strong)]/70 dark:border-white/15 bg-[var(--bg-surface)]/92 dark:bg-[#0f2247]/88 backdrop-blur-2xl shadow-[0_28px_80px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col"
      role="dialog"
      aria-label="Start menu"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="p-6 pb-4 space-y-5">
        {/* Search Bar */}
        <div className="relative">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, files, and settings..."
            className="w-full rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 pl-10 pr-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Pinned Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold text-[var(--text-primary)]">Pinned</h2>
            <button
              type="button"
              onClick={() => {
                onOpenWindow('apps');
                onCloseMenu();
              }}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              All apps
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 max-h-[250px] overflow-y-auto">
            {visibleItems.map((item) => {
              const key = item.kind === 'window' ? `win-${item.id}` : `app-${item.appId}`;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (item.kind === 'window') {
                      onOpenWindow(item.id);
                    } else {
                      onOpenAppLauncher(item.appId);
                    }
                    onCloseMenu();
                  }}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg py-2.5 px-2 hover:bg-[var(--bg-elevated)]/90 transition-colors cursor-pointer"
                >
                  {item.icon}
                  <span className="text-[11px] font-medium text-[var(--text-primary)] text-center leading-tight truncate w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
            {visibleItems.length === 0 && (
              <p className="col-span-4 py-6 text-center text-xs text-[var(--text-muted)]">
                No matching apps or settings.
              </p>
            )}
          </div>
        </div>

        {/* Recommended Quick Downloads */}
        <div className="space-y-2.5 pt-1">
          <h2 className="text-xs font-semibold text-[var(--text-primary)] px-1">Recommended</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onDownloadInstallSh();
                onCloseMenu();
              }}
              className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-[var(--bg-elevated)]/90 transition-colors text-left cursor-pointer"
            >
              <FileCode2 className="h-6 w-6 text-[var(--accent)] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono-data font-medium text-[var(--text-primary)] truncate">
                  install.sh
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Ubuntu 26.04.1 LTS direct installer
                </p>
              </div>
              <Download className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                onDownloadBundle();
                onCloseMenu();
              }}
              className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-[var(--bg-elevated)]/90 transition-colors text-left cursor-pointer"
            >
              <Package className="h-6 w-6 text-[#22c55e] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono-data font-medium text-[var(--text-primary)] truncate">
                  winshell11-ubuntu-bundle.zip
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Python 3, PySide6 & .deb package
                </p>
              </div>
              <Download className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* Footer User & Power Bar */}
      <div className="px-6 py-3 bg-[var(--bg-canvas)]/75 border-t border-[var(--border-hairline)] flex items-center justify-between relative">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-7 w-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <User className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-primary)] truncate">suxrob</p>
            <p className="text-[10px] text-[var(--text-muted)] truncate">
              Ubuntu 26.04.1 LTS · VM {vmState}
            </p>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setPowerOpen((v) => !v)}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Power options"
          >
            <Power className="h-4 w-4" />
          </button>

          {powerOpen && (
            <div className="absolute bottom-10 right-0 w-44 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-1.5 space-y-0.5 z-10">
              {vmState !== 'running' ? (
                <button
                  type="button"
                  onClick={() => {
                    onStartVm();
                    setPowerOpen(false);
                    onCloseMenu();
                  }}
                  className="w-full flex items-center gap-2 rounded-md px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 text-[var(--status-ok)]" /> Start Windows
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onRestartVm();
                      setPowerOpen(false);
                      onCloseMenu();
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Restart VM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onStopVm();
                      setPowerOpen(false);
                      onCloseMenu();
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 text-[var(--status-err)]" /> Shut down VM
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
