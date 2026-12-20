import {
  Folder,
  HardDrive,
  FileCode2,
  Download,
  Home,
  Monitor,
  FileText,
  ChevronRight,
  FolderSync,
  Trash2,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { OFFICIAL_CHROME_URL, OFFICIAL_MICROSOFT_ISO_URL } from '../../shared/catalog.ts';
import type { SharedFolderEntry, VmConfig } from '../../shared/types.ts';

export type ExplorerLocation = 'home' | 'pc' | 'downloads' | 'shared' | 'recycle';

interface FileExplorerViewProps {
  initialLocation?: ExplorerLocation;
  vmConfig: VmConfig;
  sharedFolders: SharedFolderEntry[];
  onDownloadInstallSh: () => void;
  onDownloadBundle: () => void;
  onOpenSharedManager: () => void;
  onOpenBundleExplorer: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

const LOCATION_TITLES: Record<ExplorerLocation, string> = {
  home: 'Home',
  pc: 'This PC',
  downloads: 'Downloads',
  shared: 'Shared Ubuntu Folders',
  recycle: 'Recycle Bin',
};

export function FileExplorerView({
  initialLocation = 'home',
  vmConfig,
  sharedFolders,
  onDownloadInstallSh,
  onDownloadBundle,
  onOpenSharedManager,
  onOpenBundleExplorer,
  onNotify,
}: FileExplorerViewProps) {
  const [location, setLocation] = useState<ExplorerLocation>(initialLocation);
  const [trashedItems, setTrashedItems] = useState<string[]>([]);

  useEffect(() => {
    setLocation(initialLocation);
  }, [initialLocation]);

  return (
    <div className="flex flex-col h-full min-h-[380px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
      {/* Explorer Address Bar */}
      <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
          <Monitor className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>This PC</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          <span className="text-[var(--text-primary)] font-medium">
            {LOCATION_TITLES[location]}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSharedManager}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
        >
          <FolderSync className="h-3.5 w-3.5 text-[var(--accent)]" />
          Manage WebDAV
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Left Navigation Pane */}
        <aside className="w-44 shrink-0 border-r border-[var(--border-hairline)] p-2 space-y-1 bg-[var(--bg-canvas)]/40 hidden sm:block">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'downloads', label: 'Downloads', icon: Download },
              { id: 'pc', label: 'This PC', icon: HardDrive },
              { id: 'shared', label: 'Ubuntu Shared', icon: FolderSync },
              { id: 'recycle', label: 'Recycle Bin', icon: Trash2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setLocation(id)}
              className={`w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                location === id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </aside>

        {/* Main Content Grid */}
        <div className="flex-1 p-5 overflow-y-auto space-y-6">
          {location === 'home' && (
            <>
              <div className="space-y-3">
                <h2 className="text-xs font-semibold text-[var(--text-muted)]">
                  Ubuntu Integration Package (Real Downloads)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={onDownloadInstallSh}
                    className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent)] p-3.5 text-left transition-colors cursor-pointer"
                  >
                    <FileCode2 className="h-7 w-7 text-[var(--accent)] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-mono-data font-medium text-[var(--text-primary)] truncate">
                        install.sh
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        Safe confirmed installer (Ubuntu 26.04 / 24.04)
                      </p>
                    </div>
                    <Download className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={onDownloadBundle}
                    className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent)] p-3.5 text-left transition-colors cursor-pointer"
                  >
                    <FileText className="h-7 w-7 text-[#22c55e] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-mono-data font-medium text-[var(--text-primary)] truncate">
                        winshell11-ubuntu-bundle.zip
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        Full Python 3 / PySide6 / KVM / .deb source
                      </p>
                    </div>
                    <Download className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-xs font-semibold text-[var(--text-muted)]">
                  Mapped Shared Folders ({sharedFolders.filter((f) => f.enabled).length} active)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {sharedFolders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLocation('shared')}
                      className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/40 hover:bg-[var(--bg-elevated)] p-3 text-left transition-colors cursor-pointer"
                    >
                      <Folder className="h-6 w-6 text-[#f59e0b] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {f.guestLabel}
                        </p>
                        <p className="text-[11px] font-mono-data text-[var(--text-muted)] truncate">
                          {f.accessMode === 'read-only' ? 'Read-only' : 'Read / Write'}
                        </p>
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onOpenBundleExplorer}
                    className="flex items-center gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/40 hover:bg-[var(--bg-elevated)] p-3 text-left transition-colors cursor-pointer"
                  >
                    <Folder className="h-6 w-6 text-[var(--accent)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        winshell11/ source
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Inspect Python modules
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </>
          )}

          {location === 'downloads' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-muted)]">
                Mapped host path: <code className="font-mono-data text-[var(--text-primary)]">~/Downloads</code> · Verified official installers are saved here and opened inside Windows 11 Pro over SPICE WebDAV.
              </p>

              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-lg overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--bg-canvas)]/40">
                  <div className="min-w-0">
                    <p className="text-sm font-mono-data font-medium text-[var(--text-primary)]">install.sh</p>
                    <p className="text-xs text-[var(--text-muted)]">Safe dependency-checked installer for Ubuntu 26.04.1 LTS</p>
                  </div>
                  <button
                    type="button"
                    onClick={onDownloadInstallSh}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--bg-canvas)]/40">
                  <div className="min-w-0">
                    <p className="text-sm font-mono-data font-medium text-[var(--text-primary)]">winshell11-ubuntu-bundle.zip</p>
                    <p className="text-xs text-[var(--text-muted)]">Complete Python 3 / PySide6 / KVM / libvirt / .deb project</p>
                  </div>
                  <button
                    type="button"
                    onClick={onDownloadBundle}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--bg-canvas)]/40">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">Windows 11 Pro x64 ISO (Official Microsoft)</p>
                    <p className="text-xs font-mono-data text-[var(--text-muted)] truncate">Target: {vmConfig.isoPath}</p>
                  </div>
                  <a
                    href={OFFICIAL_MICROSOFT_ISO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
                  >
                    Microsoft <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--bg-canvas)]/40">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">Google Chrome Installer (Official EXE)</p>
                    <p className="text-xs text-[var(--text-muted)]">Download inside Windows 11 Pro or copy from ~/Downloads</p>
                  </div>
                  <a
                    href={OFFICIAL_CHROME_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
                  >
                    google.com <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {location === 'pc' && (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold text-[var(--text-muted)]">Devices and drives</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4 flex items-center gap-3.5">
                  <HardDrive className="h-9 w-9 text-[var(--accent)] shrink-0" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Windows 11 Pro (C:) · qcow2 target
                    </p>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div className="h-full w-[28%] bg-[var(--accent)] rounded-full" />
                    </div>
                    <p className="text-xs font-mono-data text-[var(--text-muted)]">
                      Configured size: {vmConfig.diskGb} GB ({vmConfig.diskPath})
                    </p>
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4 flex items-center gap-3.5">
                  <FolderSync className="h-9 w-9 text-[#f59e0b] shrink-0" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      Ubuntu SPICE WebDAV (Z:)
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {sharedFolders.filter((f) => f.enabled).length} host directories mapped
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {location === 'shared' && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold text-[var(--text-muted)]">
                Ubuntu 26.04.1 LTS Host Directories
              </h2>
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-lg overflow-hidden">
                {sharedFolders.map((folder) => (
                  <div key={folder.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--bg-canvas)]/40">
                    <div className="flex items-center gap-3 min-w-0">
                      <Folder className="h-5 w-5 text-[#f59e0b] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {folder.guestLabel}
                        </p>
                        <p className="text-xs font-mono-data text-[var(--text-muted)] truncate">
                          {folder.hostPath}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-[var(--text-muted)] whitespace-nowrap shrink-0">
                      {folder.enabled ? (folder.accessMode === 'read-only' ? 'Read-only' : 'Read / Write') : 'Paused'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {location === 'recycle' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[var(--text-muted)]">
                  Preview Recycle Bin — Never touches your real Ubuntu Trash or Windows Recycle Bin files.
                </p>
                {trashedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTrashedItems([]);
                      onNotify('Preview Recycle Bin emptied.', 'ok');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--status-err)] hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Empty Recycle Bin
                  </button>
                )}
              </div>

              {trashedItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-10 text-center space-y-2">
                  <Trash2 className="h-8 w-8 mx-auto text-[var(--text-muted)] opacity-60" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">Recycle Bin is empty</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Real Windows deleted files live inside your KVM Windows 11 Pro guest Recycle Bin.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-lg">
                  {trashedItems.map((item) => (
                    <div key={item} className="px-4 py-3 flex items-center justify-between text-xs">
                      <span className="font-mono-data">{item}</span>
                      <button
                        type="button"
                        onClick={() => setTrashedItems((prev) => prev.filter((i) => i !== item))}
                        className="inline-flex items-center gap-1 text-[var(--accent)] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
