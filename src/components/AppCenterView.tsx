import {
  Search,
  ExternalLink,
  Download,
  SlidersHorizontal,
  X,
  Play,
  Globe,
  FileText,
  Code2,
  Palette,
  Film,
  MessageSquare,
  Gamepad2,
  Wrench,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { APP_CATEGORIES } from '../../shared/catalog.ts';
import type { AppCatalogEntry, AppCategory } from '../../shared/types.ts';
import { buildDesktopEntryFile, copyToClipboard, triggerTextDownload } from '../utils/storage.ts';

interface AppCenterViewProps {
  initialCategory?: 'All' | AppCategory;
  initialSearch?: string;
  apps: AppCatalogEntry[];
  clipboardMode: string;
  vmName: string;
  onToggleInstalled: (id: string) => void;
  onToggleShortcut: (id: string) => void;
  onUpdateAppArgs: (id: string, executablePath: string, defaultArgs: string) => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

const CATEGORY_ICONS: Record<AppCategory, typeof Globe> = {
  Browsers: Globe,
  Office: FileText,
  Development: Code2,
  'Graphics and Design': Palette,
  Multimedia: Film,
  Communication: MessageSquare,
  Games: Gamepad2,
  Utilities: Wrench,
};

export function AppCenterView({
  initialCategory = 'All',
  initialSearch = '',
  apps,
  clipboardMode,
  vmName,
  onToggleInstalled,
  onToggleShortcut,
  onUpdateAppArgs,
  onNotify,
}: AppCenterViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | AppCategory>(initialCategory);
  const [search, setSearch] = useState(initialSearch);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);
  const [editingApp, setEditingApp] = useState<AppCatalogEntry | null>(null);
  const [uninstallApp, setUninstallApp] = useState<AppCatalogEntry | null>(null);
  const [editExec, setEditExec] = useState('');
  const [editArgs, setEditArgs] = useState('');
  const [vmHostIp, setVmHostIp] = useState('192.168.122.42');

  const query = search.trim().toLowerCase();
  const filtered = apps.filter((app) => {
    const matchesCat = selectedCategory === 'All' || app.category === selectedCategory;
    const matchesSearch =
      !query ||
      app.name.toLowerCase().includes(query) ||
      app.publisher.toLowerCase().includes(query) ||
      app.description.toLowerCase().includes(query);
    return matchesCat && matchesSearch;
  });

  const handleOpenEdit = (app: AppCatalogEntry) => {
    setEditingApp(app);
    setEditExec(app.executablePath);
    setEditArgs(app.defaultArgs);
  };

  const handleSaveEdit = () => {
    if (!editingApp) return;
    onUpdateAppArgs(editingApp.id, editExec.trim() || editingApp.executablePath, editArgs.trim());
    setEditingApp(null);
    onNotify(`Updated launch command for ${editingApp.name}.`, 'ok');
  };

  const handleExportShortcut = (app: AppCatalogEntry) => {
    const safeIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(vmHostIp.trim()) ? vmHostIp.trim() : '192.168.122.42';
    const content = buildDesktopEntryFile(app, safeIp, clipboardMode, vmName);
    triggerTextDownload(`winshell11-${app.id}.desktop`, content, 'application/x-desktop');
    onNotify(
      app.seamlessSupported
        ? `Exported FreeRDP 3 RemoteApp shortcut for ${app.name}.`
        : `Exported SPICE full-desktop launcher for ${app.name}.`,
      'ok'
    );
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1280px] mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Application Center
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Official Microsoft Store and verified vendor EXE/MSI portals only · Installs happen inside genuine Windows 11 Pro
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>VM RDP IP</span>
          <input
            type="text"
            value={vmHostIp}
            onChange={(e) => setVmHostIp(e.target.value)}
            className="w-36 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-data text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </label>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Search Chrome, Store, Telegram, Steam, Adobe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] w-fit">
          {(['All', ...APP_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">No matching applications found</p>
          <p className="text-xs text-[var(--text-muted)]">
            Try clearing your search filter or switching to another category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((app) => {
            const Icon = CATEGORY_ICONS[app.category];
            const statusText = app.builtIn
              ? 'Built into Windows 11 Pro'
              : app.installed
                ? 'Marked installed in VM'
                : 'Not installed yet';
            return (
              <article
                key={app.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-[var(--accent)]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-[var(--text-primary)] truncate">
                        {app.name}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        {app.category} · {app.installerType} · {statusText}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {app.description}
                  </p>
                  {app.compatibilityNote && (
                    <p className="text-[11px] text-[var(--status-warn)] leading-relaxed">
                      Note: {app.compatibilityNote}
                    </p>
                  )}
                  <p className="text-xs text-[var(--text-muted)] font-mono-data truncate">
                    {app.verifiedDomain} · {app.seamlessSupported ? 'Seamless RemoteApp' : 'Full Windows desktop'}
                  </p>
                </div>

                <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={app.installed}
                        disabled={app.builtIn}
                        onChange={() => onToggleInstalled(app.id)}
                        className="rounded accent-[var(--accent)]"
                      />
                      {app.builtIn ? 'Built-in' : 'Installed'}
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={app.shortcutEnabled}
                        onChange={() => onToggleShortcut(app.id)}
                        className="rounded accent-[var(--accent)]"
                      />
                      Ubuntu shortcut
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {app.id !== 'ms-store' ? (
                      <a
                        href={app.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        Official download <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyToClipboard('Get-AppxPackage *WindowsStore* | Select Name, Status');
                          onNotify(
                            ok ? 'Copied Store check command for guest PowerShell.' : 'Could not copy command.',
                            ok ? 'ok' : 'info'
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Copy Store check
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleExportShortcut(app)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {app.seamlessSupported ? <Play className="h-3 w-3" /> : <Download className="h-3 w-3" />}
                      Launch (.desktop)
                    </button>

                    <div className="flex items-center gap-2 ml-auto">
                      {!app.builtIn && app.uninstallHint && (
                        <button
                          type="button"
                          onClick={() => setUninstallApp(app)}
                          className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--status-err)] cursor-pointer"
                          aria-label={`Uninstall instructions for ${app.name}`}
                          title="Uninstall guidance"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(app)}
                        className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label={`Configure launch args for ${app.name}`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Args
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Launch Command Modal */}
      {editingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  RemoteApp Command — {editingApp.name}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Windows passwords are never stored inside .desktop shortcut files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingApp(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">Windows Executable Path</span>
                <input
                  type="text"
                  value={editExec}
                  onChange={(e) => setEditExec(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-mono-data text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">Optional Launch Arguments</span>
                <input
                  type="text"
                  value={editArgs}
                  onChange={(e) => setEditArgs(e.target.value)}
                  placeholder="e.g. --new-window"
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-mono-data text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => setEditingApp(null)}
                className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Save command
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Uninstall Guidance Modal */}
      {uninstallApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Uninstall {uninstallApp.name} Inside Windows
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Run this inside your genuine Windows 11 Pro guest to remove {uninstallApp.name} safely:
            </p>
            <pre className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs font-mono-data text-[var(--text-primary)] overflow-x-auto">
              {uninstallApp.uninstallHint}
            </pre>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(uninstallApp.uninstallHint ?? '');
                  onNotify(ok ? 'Copied uninstall guidance.' : 'Clipboard unavailable.', ok ? 'ok' : 'error');
                }}
                className="rounded-lg border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Copy hint
              </button>
              <button
                type="button"
                onClick={() => setUninstallApp(null)}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
