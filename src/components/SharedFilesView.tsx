import { Plus, Trash2, Clipboard } from 'lucide-react';
import { useState } from 'react';
import type { ClipboardMode, SharedFolderEntry } from '../../shared/types.ts';
import { isForbiddenSharedPath } from '../utils/storage.ts';

interface SharedFilesViewProps {
  folders: SharedFolderEntry[];
  clipboardMode: ClipboardMode;
  onAddFolder: (entry: Omit<SharedFolderEntry, 'id'>) => void;
  onToggleFolder: (id: string) => void;
  onDeleteFolder: (id: string) => void;
  onChangeClipboardMode: (mode: ClipboardMode) => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

const CLIPBOARD_OPTIONS: Array<{ id: ClipboardMode; label: string; detail: string }> = [
  { id: 'bidirectional', label: 'Bidirectional', detail: 'Copy and paste freely between Ubuntu and Windows 11.' },
  { id: 'host-to-guest', label: 'Ubuntu to Windows', detail: 'Allow pasting from Ubuntu into Windows only.' },
  { id: 'guest-to-host', label: 'Windows to Ubuntu', detail: 'Allow pasting from Windows into Ubuntu only.' },
  { id: 'disabled', label: 'Disabled', detail: 'Isolate clipboards completely for strict workflows.' },
];

export function SharedFilesView({
  folders,
  clipboardMode,
  onAddFolder,
  onToggleFolder,
  onDeleteFolder,
  onChangeClipboardMode,
  onNotify,
}: SharedFilesViewProps) {
  const [hostPath, setHostPath] = useState('');
  const [guestLabel, setGuestLabel] = useState('');
  const [accessMode, setAccessMode] = useState<'read-write' | 'read-only'>('read-write');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pathError = isForbiddenSharedPath(hostPath);
    if (pathError) {
      setError(pathError);
      return;
    }
    if (!guestLabel.trim()) {
      setError('Enter a short display label shown inside Windows Explorer.');
      return;
    }
    setError(null);
    onAddFolder({
      hostPath: hostPath.trim(),
      guestLabel: guestLabel.trim(),
      accessMode,
      enabled: true,
    });
    setHostPath('');
    setGuestLabel('');
    onNotify('Shared SPICE WebDAV folder added.', 'ok');
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1160px] mx-auto w-full">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Shared Files & Clipboard
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Map Ubuntu directories into Windows 11 Pro over SPICE WebDAV without exposing system root paths.
        </p>
      </div>

      {/* Add Shared Folder Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Add Host Folder Mapping
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <label className="md:col-span-5 space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Ubuntu Directory Path</span>
            <input
              type="text"
              value={hostPath}
              onChange={(e) => setHostPath(e.target.value)}
              placeholder="~/Projects/WinShare"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-data text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </label>

          <label className="md:col-span-4 space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Windows Drive Label</span>
            <input
              type="text"
              value={guestLabel}
              onChange={(e) => setGuestLabel(e.target.value)}
              placeholder="Ubuntu Projects"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </label>

          <label className="md:col-span-3 space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Access Mode</span>
            <select
              value={accessMode}
              onChange={(e) => setAccessMode(e.target.value as 'read-write' | 'read-only')}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="read-write">Read / Write</option>
              <option value="read-only">Read-only</option>
            </select>
          </label>
        </div>

        {error && <p className="text-xs text-[var(--status-err)]">{error}</p>}

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Folder Mapping
        </button>
      </form>

      {/* Mapped Folders Table */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Active SPICE WebDAV Mappings
          </h2>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {folders.length} configured
          </span>
        </div>

        {folders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            No shared folders configured yet. Add a directory under ~/ or /home/ above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[var(--text-muted)] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <tr>
                  <th className="py-2.5 px-6 font-medium">Windows Label</th>
                  <th className="py-2.5 px-4 font-medium">Ubuntu Path</th>
                  <th className="py-2.5 px-4 font-medium">Permission</th>
                  <th className="py-2.5 px-4 font-medium">State</th>
                  <th className="py-2.5 px-6 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {folders.map((folder) => (
                  <tr key={folder.id} className="hover:bg-[var(--bg-elevated)]/50 transition-colors">
                    <td className="py-3 px-6 font-medium text-[var(--text-primary)]">
                      {folder.guestLabel}
                    </td>
                    <td className="py-3 px-4 font-mono-data text-xs text-[var(--text-secondary)]">
                      {folder.hostPath}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {folder.accessMode === 'read-only' ? 'Read-only' : 'Read / Write'}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onToggleFolder(folder.id)}
                        className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        {folder.enabled ? 'Enabled' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteFolder(folder.id)}
                        className="inline-flex items-center gap-1 text-xs text-[var(--status-err)] hover:underline cursor-pointer"
                        aria-label={`Remove ${folder.guestLabel}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Clipboard Policy */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Clipboard className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Clipboard Sharing Policy
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CLIPBOARD_OPTIONS.map((opt) => {
            const active = clipboardMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeClipboardMode(opt.id)}
                className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                }`}
              >
                <p className={`text-xs font-semibold ${active ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}`}>
                  {opt.label}
                </p>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{opt.detail}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
