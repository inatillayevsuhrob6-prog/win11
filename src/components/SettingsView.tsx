import { Camera, RotateCcw, Trash2, Usb, Sun, Moon, RotateCw } from 'lucide-react';
import { useState } from 'react';
import type {
  GraphicsMode,
  HostProfile,
  NetworkMode,
  SnapshotEntry,
  ThemeMode,
  VmConfig,
} from '../../shared/types.ts';

interface SettingsViewProps {
  theme: ThemeMode;
  vmConfig: VmConfig;
  hostProfile: HostProfile;
  snapshots: SnapshotEntry[];
  onToggleTheme: () => void;
  onUpdateVmConfig: (patch: Partial<VmConfig>) => void;
  onToggleUsbRule: (id: string) => void;
  onCreateSnapshot: (label: string, description: string) => void;
  onRestoreSnapshot: (id: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onResetWorkspace: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

export function SettingsView({
  theme,
  vmConfig,
  hostProfile,
  snapshots,
  onToggleTheme,
  onUpdateVmConfig,
  onToggleUsbRule,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onResetWorkspace,
  onNotify,
}: SettingsViewProps) {
  const [snapLabel, setSnapLabel] = useState('');
  const [snapDesc, setSnapDesc] = useState('');
  const [pendingDelete, setPendingDelete] = useState<SnapshotEntry | null>(null);
  const maxSafeCpu = Math.max(2, hostProfile.cpuThreads - 2);
  const maxSafeRam = Math.max(4, hostProfile.ramGb - 2);

  const handleAddSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = snapLabel.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (cleaned.length < 2) {
      onNotify('Enter a snapshot name using letters, numbers, or dashes.', 'error');
      return;
    }
    onCreateSnapshot(cleaned, snapDesc.trim() || 'Manual restore point before Windows update.');
    setSnapLabel('');
    setSnapDesc('');
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1160px] mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            VM Settings & Snapshots
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Changes update both your live preview and the generated Ubuntu 26.04 / 24.04 bundle defaults.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Switch to Light Mica' : 'Switch to Dark Mica'}
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" /> Reset defaults
          </button>
        </div>
      </div>

      {/* Compute & Display */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Hardware, Graphics & Network
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">CPU Cores</span>
              <span className="font-mono-data font-semibold text-[var(--text-primary)]">
                {vmConfig.cpuCores} / {maxSafeCpu} safe
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={maxSafeCpu}
              step={1}
              value={Math.min(vmConfig.cpuCores, maxSafeCpu)}
              onChange={(e) => onUpdateVmConfig({ cpuCores: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">RAM Allocation</span>
              <span className="font-mono-data font-semibold text-[var(--text-primary)]">
                {vmConfig.ramGb} GB / {maxSafeRam} GB safe
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={maxSafeRam}
              step={1}
              value={Math.min(vmConfig.ramGb, maxSafeRam)}
              onChange={(e) => onUpdateVmConfig({ ramGb: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">Virtual Disk (qcow2)</span>
              <span className="font-mono-data font-semibold text-[var(--text-primary)]">
                {vmConfig.diskGb} GB
              </span>
            </div>
            <input
              type="range"
              min={64}
              max={256}
              step={8}
              value={vmConfig.diskGb}
              onChange={(e) => onUpdateVmConfig({ diskGb: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[var(--border-hairline)] pt-5">
          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Display Resolution</span>
            <select
              value={vmConfig.displayResolution}
              onChange={(e) => onUpdateVmConfig({ displayResolution: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-data text-[var(--text-primary)]"
            >
              <option value="1920x1080">1920x1080 (Full HD)</option>
              <option value="2560x1440">2560x1440 (QHD)</option>
              <option value="3840x2160">3840x2160 (4K UHD)</option>
              <option value="1600x900">1600x900 (Compact)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Graphics Adapter</span>
            <select
              value={vmConfig.graphicsMode}
              onChange={(e) => onUpdateVmConfig({ graphicsMode: e.target.value as GraphicsMode })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="virtio">VirtIO GPU (Recommended)</option>
              <option value="qxl">QXL (Classic SPICE)</option>
              <option value="spice-gl">VirtIO + SPICE GL (Experimental 3D)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Network Mode</span>
            <select
              value={vmConfig.networkMode}
              onChange={(e) => onUpdateVmConfig({ networkMode: e.target.value as NetworkMode })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="nat">Shared NAT (default libvirt)</option>
              <option value="bridge">Bridged LAN ({vmConfig.bridgeInterface})</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-6 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--text-secondary)]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={vmConfig.secureBootEnabled}
              onChange={(e) => onUpdateVmConfig({ secureBootEnabled: e.target.checked })}
              className="rounded accent-[var(--accent)]"
            />
            OVMF UEFI Secure Boot
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={vmConfig.tpm2Enabled}
              onChange={(e) => onUpdateVmConfig({ tpm2Enabled: e.target.checked })}
              className="rounded accent-[var(--accent)]"
            />
            Virtual TPM 2.0 (swtpm)
          </label>
        </div>
      </section>

      {/* Startup, Notifications & App Integration */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Startup Behavior, Notifications & App Integration
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Startup Behavior (Ubuntu Launcher)</span>
            <select
              value={vmConfig.startupMode}
              onChange={(e) => onUpdateVmConfig({ startupMode: e.target.value as VmConfig['startupMode'] })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="direct-win11">Open Windows 11 Pro full-screen directly</option>
              <option value="windowed-win11">Open Windows 11 Pro in normal window</option>
              <option value="manager">Open WinShell Control Center first</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)]">Default Application Integration</span>
            <select
              value={vmConfig.integrationMode}
              onChange={(e) => onUpdateVmConfig({ integrationMode: e.target.value as VmConfig['integrationMode'] })}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="remoteapp">FreeRDP 3 RemoteApp (individual windows)</option>
              <option value="spice-desktop">Full Windows 11 Pro desktop (SPICE)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-[var(--text-secondary)]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={vmConfig.notificationsEnabled}
              onChange={(e) => onUpdateVmConfig({ notificationsEnabled: e.target.checked })}
              className="rounded accent-[var(--accent)]"
            />
            Desktop notifications
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={vmConfig.autoExportShortcuts}
              onChange={(e) => onUpdateVmConfig({ autoExportShortcuts: e.target.checked })}
              className="rounded accent-[var(--accent)]"
            />
            Auto-sync Ubuntu .desktop shortcuts
          </label>
        </div>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed border-t border-[var(--border-hairline)] pt-3">
          Gaming & Graphics note: Virtual VirtIO/QXL adapters support desktop apps and compatible 2D/older titles. Modern DirectX 12 games and GPU-heavy Adobe/3D workflows require dedicated GPU passthrough (VFIO), and anti-cheat titles may block virtual machines.
        </p>
      </section>

      {/* USB Passthrough */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Usb className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            USB Device Passthrough Rules
          </h2>
        </div>
        <div className="divide-y divide-[var(--border-hairline)]">
          {vmConfig.usbRules.map((rule) => (
            <div key={rule.id} className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">{rule.label}</p>
                <p className="text-xs font-mono-data text-[var(--text-muted)]">
                  VID:{rule.vendorId} · PID:{rule.productId}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={() => onToggleUsbRule(rule.id)}
                  className="rounded accent-[var(--accent)]"
                />
                {rule.enabled ? 'Pass through' : 'Host only'}
              </label>
            </div>
          ))}
        </div>
      </section>

      {/* Snapshots */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            VM Snapshots & Recovery
          </h2>
        </div>

        <form onSubmit={handleAddSnapshot} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={snapLabel}
            onChange={(e) => setSnapLabel(e.target.value)}
            placeholder="pre-update-checkpoint"
            className="md:col-span-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-data text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <input
            type="text"
            value={snapDesc}
            onChange={(e) => setSnapDesc(e.target.value)}
            placeholder="Optional description..."
            className="md:col-span-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            className="md:col-span-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Create snapshot
          </button>
        </form>

        <div className="divide-y divide-[var(--border-hairline)]">
          {snapshots.map((snap) => (
            <div
              key={snap.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-mono-data font-medium text-[var(--text-primary)]">
                  {snap.label}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{snap.description}</p>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {snap.createdAt} · {snap.sizeGb.toFixed(1)} GB · Parent: {snap.parentLabel}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onRestoreSnapshot(snap.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(snap)}
                  className="inline-flex items-center gap-1 text-xs text-[var(--status-err)] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Delete snapshot?
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Remove <span className="font-mono-data text-[var(--text-primary)]">{pendingDelete.label}</span>{' '}
              from the recovery list. This preview action does not affect any Ubuntu host files.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSnapshot(pendingDelete.id);
                  setPendingDelete(null);
                }}
                className="rounded-lg bg-[var(--status-err)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Delete snapshot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
