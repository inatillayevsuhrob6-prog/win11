import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import {
  OFFICIAL_HOST_PROFILES,
  OFFICIAL_MICROSOFT_ISO_URL,
  OFFICIAL_SPICE_GUEST_URL,
  OFFICIAL_VIRTIO_WIN_URL,
  REQUIRED_UBUNTU_APT_PACKAGES,
  UBUNTU_GROUP_COMMAND,
  UBUNTU_INSTALL_COMMAND,
  UBUNTU_VENV_COMMAND,
} from '../../shared/catalog.ts';
import type { HostProfile, VmConfig } from '../../shared/types.ts';
import { buildDomainXmlPreview, copyToClipboard, recommendFromHost } from '../utils/storage.ts';

interface SetupWizardViewProps {
  step: number;
  hostProfile: HostProfile;
  vmConfig: VmConfig;
  wizardCompleted: boolean;
  onStepChange: (step: number) => void;
  onSelectHostProfile: (profileId: string) => void;
  onUpdateVmConfig: (patch: Partial<VmConfig>) => void;
  onCompleteWizard: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

const STEP_TITLES = [
  'Check Ubuntu version',
  'Check CPU virtualization',
  'Check RAM and storage',
  'Check KVM availability',
  'Verify required packages',
  'Install missing dependencies',
  'Select Windows 11 Pro ISO',
  'Configure virtual machine',
  'Install Windows officially',
  'Configure integration tools',
  'Complete setup',
];

function StatusMark({ status }: { status: 'pass' | 'warn' | 'fail' }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-ok)]">
        <CheckCircle2 className="h-4 w-4" /> Pass
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-warn)]">
        <AlertTriangle className="h-4 w-4" /> Action needed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-err)]">
      <XCircle className="h-4 w-4" /> Blocked
    </span>
  );
}

export function SetupWizardView({
  step,
  hostProfile,
  vmConfig,
  wizardCompleted,
  onStepChange,
  onSelectHostProfile,
  onUpdateVmConfig,
  onCompleteWizard,
  onNotify,
}: SetupWizardViewProps) {
  const missingPackages = REQUIRED_UBUNTU_APT_PACKAGES.filter(
    (p) => !hostProfile.installedPackages.includes(p)
  );
  const recommended = recommendFromHost(
    hostProfile.cpuThreads,
    hostProfile.ramGb,
    hostProfile.freeStorageGb
  );
  const isUbuntuLts =
    hostProfile.ubuntuVersion.includes('26.04') || hostProfile.ubuntuVersion.includes('24.04');
  const virtOk = hostProfile.virtualizationFlag === 'vmx' || hostProfile.virtualizationFlag === 'svm';
  const ramOk = hostProfile.ramGb >= 8;
  const storageOk = hostProfile.freeStorageGb >= 64;

  const handleCopy = async (label: string, text: string) => {
    const ok = await copyToClipboard(text);
    onNotify(ok ? `Copied ${label}` : 'Clipboard unavailable in browser context.', ok ? 'ok' : 'error');
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1200px] mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            First-Run Compatibility Setup Wizard
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Step {step} of 11 · {STEP_TITLES[step - 1]}
            {wizardCompleted ? ' · Completed previously' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {OFFICIAL_HOST_PROFILES.map((profile) => {
            const active = profile.id === hostProfile.id;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectHostProfile(profile.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {profile.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Linear Progress Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <ol className="lg:col-span-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 flex flex-col gap-1">
          {STEP_TITLES.map((title, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = num < step || wizardCompleted;
            return (
              <li key={num}>
                <button
                  type="button"
                  onClick={() => onStepChange(num)}
                  className={`w-full text-left flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-mono-data mr-2 opacity-70">{String(num).padStart(2, '0')}</span>
                    {title}
                  </span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="lg:col-span-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col gap-6">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div className="space-y-1">
              <p className="text-xs text-[var(--text-muted)] font-mono-data">
                Step {step} / 11
              </p>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                {STEP_TITLES[step - 1]}
              </h2>
            </div>
          </div>

          {/* Step Body */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {hostProfile.ubuntuVersion}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Kernel {hostProfile.kernel} · Non-destructive check (no partitions modified)
                  </p>
                </div>
                <StatusMark status={isUbuntuLts ? 'pass' : 'warn'} />
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Your confirmed host version is <strong className="font-semibold text-[var(--text-primary)]">Ubuntu 26.04.1 LTS (resolute)</strong>.
                Both Ubuntu 26.04 LTS and Ubuntu 24.04 LTS ship QEMU, libvirt, OVMF Secure Boot firmware, swtpm, and FreeRDP 3.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {hostProfile.cpuModel} ({hostProfile.cpuThreads} threads)
                  </p>
                  <p className="text-xs text-[var(--text-muted)] font-mono-data">
                    Flag: {hostProfile.virtualizationFlag}
                  </p>
                </div>
                <StatusMark status={virtOk ? 'pass' : 'fail'} />
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Hardware virtualization (Intel VT-x <code className="font-mono-data">vmx</code> or AMD-V{' '}
                <code className="font-mono-data">svm</code>) is mandatory for native-speed Windows 11 Pro execution.
              </p>
              <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 flex items-center justify-between gap-3">
                <code className="font-mono-data text-xs text-[var(--text-primary)] truncate">
                  grep -E -c '(vmx|svm)' /proc/cpuinfo
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('CPU check command', "grep -E -c '(vmx|svm)' /proc/cpuinfo")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-muted)]">Host RAM</span>
                    <StatusMark status={ramOk ? 'pass' : 'fail'} />
                  </div>
                  <p className="font-mono-data text-xl font-semibold text-[var(--text-primary)]">
                    {hostProfile.ramGb} GB
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">Recommended allocation: {recommended.ramGb} GB</p>
                </div>
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-muted)]">Free Storage</span>
                    <StatusMark status={storageOk ? 'pass' : 'fail'} />
                  </div>
                  <p className="font-mono-data text-xl font-semibold text-[var(--text-primary)]">
                    {hostProfile.freeStorageGb} GB
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">Recommended qcow2: {recommended.diskGb} GB</p>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">/dev/kvm device & libvirt daemon</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    kvm group: {hostProfile.inKvmGroup ? 'yes' : 'missing'} · libvirt group:{' '}
                    {hostProfile.inLibvirtGroup ? 'yes' : 'missing'}
                  </p>
                </div>
                <StatusMark
                  status={
                    !hostProfile.kvmAvailable
                      ? 'fail'
                      : hostProfile.inKvmGroup && hostProfile.inLibvirtGroup && hostProfile.libvirtActive
                        ? 'pass'
                        : 'warn'
                  }
                />
              </div>
              <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 flex items-center justify-between gap-3">
                <code className="font-mono-data text-xs text-[var(--text-primary)] overflow-x-auto">
                  {UBUNTU_GROUP_COMMAND}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('group command', UBUNTU_GROUP_COMMAND)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                {missingPackages.length === 0
                  ? 'All required virtualization, firmware, TPM, SPICE, and FreeRDP 3 packages are present.'
                  : `${missingPackages.length} required Ubuntu package(s) need installation before provisioning.`}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {REQUIRED_UBUNTU_APT_PACKAGES.map((pkg) => {
                  const ok = hostProfile.installedPackages.includes(pkg);
                  return (
                    <div
                      key={pkg}
                      className="flex items-center justify-between border-b border-[var(--border-hairline)] py-2 text-xs"
                    >
                      <span className="font-mono-data text-[var(--text-primary)]">{pkg}</span>
                      <span className={ok ? 'text-[var(--status-ok)]' : 'text-[var(--status-warn)]'}>
                        {ok ? 'Installed' : 'Missing'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Dependencies are installed only with your explicit terminal permission. Ubuntu 26.04 and
                24.04 enforce PEP 668, so PySide6 is installed inside a <code className="font-mono-data">--system-site-packages</code>{' '}
                virtual environment alongside APT <code className="font-mono-data">python3-libvirt</code>.
              </p>
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">1. System packages (APT)</p>
                <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 flex items-start justify-between gap-3">
                  <code className="font-mono-data text-xs text-[var(--text-primary)] break-all">
                    {UBUNTU_INSTALL_COMMAND}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('APT install command', UBUNTU_INSTALL_COMMAND)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">2. Python environment for PySide6</p>
                <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 flex items-start justify-between gap-3">
                  <code className="font-mono-data text-xs text-[var(--text-primary)] break-all">
                    {UBUNTU_VENV_COMMAND}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('venv install command', UBUNTU_VENV_COMMAND)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Point WinShell 11 Pro to a genuine Windows 11 Pro x64 ISO downloaded directly from Microsoft.
                The native bundle computes a streaming SHA-256 hash before mounting it read-only.
              </p>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">Local ISO Path</span>
                <input
                  type="text"
                  value={vmConfig.isoPath}
                  onChange={(e) => onUpdateVmConfig({ isoPath: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-mono-data text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </label>
              <a
                href={OFFICIAL_MICROSOFT_ISO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
              >
                Download genuine Windows 11 ISO from Microsoft <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {step === 8 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-[var(--text-secondary)]">
                  Previewing libvirt Q35 XML with UEFI Secure Boot and swtpm TPM 2.0.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateVmConfig({
                      cpuCores: recommended.cpuCores,
                      ramGb: recommended.ramGb,
                      diskGb: recommended.diskGb,
                    });
                    onNotify('Applied recommended host-safe resources.', 'ok');
                  }}
                  className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Apply Recommended ({recommended.cpuCores} vCPU · {recommended.ramGb} GB · {recommended.diskGb} GB)
                </button>
              </div>
              <pre className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs font-mono-data text-[var(--text-secondary)] overflow-x-auto max-h-72">
                {buildDomainXmlPreview(vmConfig)}
              </pre>
            </div>
          )}

          {step === 9 && (
            <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
              <p>
                Complete the standard Microsoft Windows 11 Pro installer inside the SPICE viewer window:
              </p>
              <ol className="list-decimal list-inside space-y-2">
                <li>Boot from the mounted Windows 11 Pro ISO and select Windows 11 Pro.</li>
                <li>Load the signed VirtIO storage driver from the attached virtio-win ISO if disk is hidden.</li>
                <li>Sign in with your Microsoft Account and keep Windows Defender & Windows Update active.</li>
                <li>Activate Windows with your genuine license key inside Windows Settings.</li>
              </ol>
              <a
                href={OFFICIAL_VIRTIO_WIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline pt-1"
              >
                Official VirtIO Windows driver documentation <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {step === 10 && (
            <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
              <p>
                Inside Windows 11 Pro, install guest integration components to unlock auto-resizing,
                clipboard sharing, shared folders, and individual RemoteApp windows:
              </p>
              <ul className="list-disc list-inside space-y-1.5">
                <li>Install <strong className="text-[var(--text-primary)]">spice-guest-tools</strong> and <strong className="text-[var(--text-primary)]">spice-webdavd</strong> for clipboard and WebDAV folders.</li>
                <li>Enable Remote Desktop (RDP) inside Windows Settings on the private libvirt NAT subnet.</li>
                <li>Return to Ubuntu to export individual <code className="font-mono-data">.desktop</code> shortcuts using <code className="font-mono-data">xfreerdp3</code>.</li>
              </ul>
              <a
                href={OFFICIAL_SPICE_GUEST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline pt-1"
              >
                Official SPICE guest tools downloads <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {step === 11 && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Your configuration for <strong className="text-[var(--text-primary)]">{vmConfig.name}</strong> is ready.
                Completing the wizard marks the VM as Ready on the Dashboard and bakes these exact settings into your downloadable Ubuntu bundle.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-y border-[var(--border-hairline)] py-4 text-sm">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">CPU & RAM</p>
                  <p className="font-mono-data font-medium text-[var(--text-primary)]">
                    {vmConfig.cpuCores} vCPU · {vmConfig.ramGb} GB
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Virtual Disk</p>
                  <p className="font-mono-data font-medium text-[var(--text-primary)]">
                    {vmConfig.diskGb} GB qcow2
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Security</p>
                  <p className="font-medium text-[var(--text-primary)]">
                    Secure Boot · TPM 2.0
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCompleteWizard}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Setup & Open Dashboard
              </button>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-4 mt-auto">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => onStepChange(step - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            {step < 11 && (
              <button
                type="button"
                onClick={() => onStepChange(step + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Next step <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
