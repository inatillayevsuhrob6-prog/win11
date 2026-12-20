import {
  Play,
  Square,
  RotateCw,
  Monitor,
  Maximize2,
  AppWindow,
  FolderSync,
  Settings,
  Download,
  ArrowRight,
  ShieldCheck,
  HardDrive,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AppCatalogEntry,
  DisplayMode,
  HostProfile,
  NavSection,
  SharedFolderEntry,
  TelemetryPoint,
  ThemeMode,
  VmConfig,
  VmRuntimeState,
} from '../../shared/types.ts';
import { TelemetrySparkline } from './TelemetrySparkline.tsx';

const DARK_HERO_URL = '/src/assets/images/winshell_dark_mica_hero_1797753339606.jpg';
const LIGHT_HERO_URL = '/src/assets/images/winshell_light_mica_hero_1797753337311.jpg';

interface DashboardViewProps {
  theme: ThemeMode;
  vmConfig: VmConfig;
  vmState: VmRuntimeState;
  hostProfile: HostProfile;
  telemetry: TelemetryPoint[];
  sharedFolders: SharedFolderEntry[];
  apps: AppCatalogEntry[];
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
  onDisplayModeChange: (mode: DisplayMode) => void;
  onNavigate: (section: NavSection) => void;
  onDownloadBundle: () => void;
}

const STATE_LABELS: Record<VmRuntimeState, { text: string; color: string }> = {
  stopped: { text: 'Stopped', color: 'text-[var(--text-muted)]' },
  starting: { text: 'Starting VM...', color: 'text-[var(--status-warn)]' },
  running: { text: 'Running', color: 'text-[var(--status-ok)]' },
  restarting: { text: 'Restarting...', color: 'text-[var(--status-warn)]' },
  stopping: { text: 'Shutting down...', color: 'text-[var(--status-warn)]' },
};

const INSTALL_LABELS = {
  unconfigured: 'Setup Required',
  installing: 'Installation In Progress',
  ready: 'Windows 11 Pro Ready',
};

export function DashboardView({
  theme,
  vmConfig,
  vmState,
  hostProfile,
  telemetry,
  sharedFolders,
  apps,
  onStart,
  onStop,
  onRestart,
  onDisplayModeChange,
  onNavigate,
  onDownloadBundle,
}: DashboardViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const heroSrc = theme === 'dark' ? DARK_HERO_URL : LIGHT_HERO_URL;
  const isBusy = vmState === 'starting' || vmState === 'stopping' || vmState === 'restarting';
  const latest = telemetry[telemetry.length - 1] ?? {
    time: '--:--',
    cpu: 0,
    ram: 0,
    diskIo: 0,
    netMbps: 0,
  };
  const statusMeta = STATE_LABELS[vmState];
  const shortcutsCount = apps.filter((a) => a.shortcutEnabled).length;
  const activeFoldersCount = sharedFolders.filter((f) => f.enabled).length;

  return (
    <div className="flex flex-col gap-6 max-w-[1280px] mx-auto w-full">
      {/* Hero VM Stage */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[300px] flex flex-col justify-between p-6 overflow-hidden bg-[var(--bg-elevated)]">
          {!imgFailed && (
            <img
              src={heroSrc}
              alt="WinShell 11 Pro desktop workstation background"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div
            className={
              theme === 'dark'
                ? 'absolute inset-0 bg-gradient-to-t from-[#13161d]/92 via-[#181c24]/60 to-[#181c24]/35'
                : 'absolute inset-0 bg-gradient-to-t from-[#0f172a]/72 via-[#1e293b]/32 to-[#1e293b]/18'
            }
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
            <span>{INSTALL_LABELS[vmConfig.installState]}</span>
            <span aria-hidden="true">·</span>
            <span>{hostProfile.ubuntuVersion}</span>
            <span className="ml-auto font-mono-data">Preview mode telemetry</span>
          </div>

          <div className="relative z-10 flex flex-col gap-4 mt-8">
            <div className="space-y-1.5 max-w-xl">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                {vmConfig.name}
              </h1>
              <p className="text-sm text-white/85 leading-relaxed">
                Genuine Windows 11 Pro KVM guest with UEFI, Secure Boot, virtual TPM 2.0, SPICE
                WebDAV folder sharing, and FreeRDP 3 RemoteApp windows.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {vmState === 'running' ? (
                <button
                  type="button"
                  onClick={onStop}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-white/95 text-[#171b24] hover:bg-white px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Square className="h-4 w-4" />
                  Stop Windows
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStart}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  {vmState === 'starting' ? 'Starting Windows...' : 'Start Windows'}
                </button>
              )}

              <button
                type="button"
                onClick={onRestart}
                disabled={vmState !== 'running' || isBusy}
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-black/25 hover:bg-black/40 text-white px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
              >
                <RotateCw className="h-4 w-4" />
                Restart VM
              </button>
            </div>
          </div>
        </div>

        {/* Right VM Control Summary */}
        <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)]">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border-hairline)] pb-3">
              <span className="text-xs font-medium text-[var(--text-muted)]">Windows Status</span>
              <span className={`text-sm font-semibold ${statusMeta.color}`}>{statusMeta.text}</span>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Allocation</p>
                <p className="font-mono-data font-medium text-[var(--text-primary)] mt-0.5">
                  {vmConfig.cpuCores} vCPU · {vmConfig.ramGb} GB
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">Virtual Disk</p>
                <p className="font-mono-data font-medium text-[var(--text-primary)] mt-0.5">
                  {vmConfig.diskGb} GB qcow2
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">Network</p>
                <p className="font-medium text-[var(--text-primary)] mt-0.5">
                  {vmConfig.networkMode === 'bridge' ? `Bridge (${vmConfig.bridgeInterface})` : 'Shared NAT'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">Firmware Security</p>
                <p className="font-medium text-[var(--text-primary)] mt-0.5">
                  {vmConfig.secureBootEnabled ? 'Secure Boot' : 'UEFI'} · {vmConfig.tpm2Enabled ? 'TPM 2.0' : 'No TPM'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[var(--text-muted)]">Desktop Presentation Mode</p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              {(
                [
                  { id: 'seamless', label: 'Seamless', icon: AppWindow },
                  { id: 'windowed', label: 'Window', icon: Monitor },
                  { id: 'fullscreen', label: 'Full', icon: Maximize2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = vmConfig.displayMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onDisplayModeChange(id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Resource Telemetry Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <TelemetrySparkline
          title="CPU Usage"
          valueLabel={`${latest.cpu.toFixed(0)}%`}
          subtitle={`${vmConfig.cpuCores} virtual cores assigned`}
          data={telemetry.map((t) => t.cpu)}
          max={100}
          strokeColor="var(--accent)"
        />
        <TelemetrySparkline
          title="RAM Usage"
          valueLabel={`${latest.ram.toFixed(0)}%`}
          subtitle={`${((latest.ram / 100) * vmConfig.ramGb).toFixed(1)} / ${vmConfig.ramGb} GB guest RAM`}
          data={telemetry.map((t) => t.ram)}
          max={100}
          strokeColor="#22c55e"
        />
        <TelemetrySparkline
          title="Storage Activity"
          valueLabel={`${latest.diskIo.toFixed(0)} MB/s`}
          subtitle={`qcow2 VirtIO · ${vmConfig.diskGb} GB max`}
          data={telemetry.map((t) => t.diskIo)}
          max={220}
          strokeColor="#f59e0b"
        />
        <TelemetrySparkline
          title="Network Throughput"
          valueLabel={`${latest.netMbps.toFixed(1)} Mbps`}
          subtitle={vmState === 'running' ? 'Connected via VirtIO NIC' : 'Interface idle'}
          data={telemetry.map((t) => t.netMbps)}
          max={120}
          strokeColor="#8b5cf6"
        />
      </section>

      {/* Action Links Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('wizard')}
          className="text-left rounded-xl border border-[var(--border-hairline)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-1.5">
            <ShieldCheck className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              11-Step Setup Wizard
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Check Ubuntu 26.04.1 LTS (resolute) readiness, VT-x/AMD-V, KVM, OVMF, and swtpm.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
            Open wizard <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('apps')}
          className="text-left rounded-xl border border-[var(--border-hairline)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-1.5">
            <AppWindow className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Application Center
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {shortcutsCount} seamless RemoteApp shortcuts ready across 8 verified categories.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
            Browse apps <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shared')}
          className="text-left rounded-xl border border-[var(--border-hairline)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-1.5">
            <FolderSync className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Shared Files & Clipboard
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {activeFoldersCount} SPICE WebDAV folders active · Clipboard {vmConfig.clipboardMode}.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
            Manage sharing <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <HardDrive className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Ubuntu Source Bundle
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Download Python 3, PySide6, libvirt, tests, and .deb packaging tailored to your VM.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onDownloadBundle}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download ZIP
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ml-auto"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
