import { Shield, Terminal, Copy, ExternalLink, Info } from 'lucide-react';
import {
  OFFICIAL_MICROSOFT_ISO_URL,
  OFFICIAL_SPICE_GUEST_URL,
  OFFICIAL_VIRTIO_WIN_URL,
  UBUNTU_GROUP_COMMAND,
  UBUNTU_INSTALL_COMMAND,
  UBUNTU_VENV_COMMAND,
} from '../../shared/catalog.ts';
import { copyToClipboard } from '../utils/storage.ts';
import { WinShellLogo } from './Icons.tsx';

export function HelpSecurityView({
  onNotify,
}: {
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}) {
  const handleCopy = async (label: string, text: string) => {
    const ok = await copyToClipboard(text);
    onNotify(ok ? `Copied ${label}` : 'Clipboard unavailable.', ok ? 'ok' : 'error');
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1100px] mx-auto w-full">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Help, Security & About
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Honest capability boundary, Ubuntu 26.04.1 LTS (resolute) command reference, and security design.
        </p>
      </div>

      {/* Honest Boundary Notice */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            How Browser Preview Pairs With Native Ubuntu KVM
          </h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          This web control center lets you configure your virtual machine, walk through the 11-step
          compatibility checklist, curate verified Windows apps, generate FreeRDP 3 <code className="font-mono-data">.desktop</code>{' '}
          shortcuts, and inspect the generated Python codebase. Telemetry charts in the browser are
          simulated for preview. When you download and run the <strong className="text-[var(--text-primary)]">winshell11-ubuntu-bundle.zip</strong>{' '}
          on your <strong className="text-[var(--text-primary)]">Ubuntu 26.04.1 LTS (resolute)</strong> machine, the Python 3 / PySide6
          application talks directly to KVM/QEMU, libvirt, OVMF Secure Boot, swtpm TPM 2.0, SPICE WebDAV,
          and FreeRDP 3.
        </p>
      </section>

      {/* Security Checklist */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Security Guarantees Built Into WinShell 11 Pro
          </h2>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-sm text-[var(--text-secondary)]">
          <li className="border-b border-[var(--border-hairline)] pb-2.5">
            Never requests or stores Windows passwords in SQLite or desktop files.
          </li>
          <li className="border-b border-[var(--border-hairline)] pb-2.5">
            Never bypasses Windows 11 Pro activation or licensing requirements.
          </li>
          <li className="border-b border-[var(--border-hairline)] pb-2.5">
            Never disables Windows Defender or Windows Update inside the guest.
          </li>
          <li className="border-b border-[var(--border-hairline)] pb-2.5">
            Uses parameterized <code className="font-mono-data">subprocess.run(..., shell=False)</code> calls exclusively.
          </li>
          <li className="border-b border-[var(--border-hairline)] pb-2.5">
            Warns against running the PySide6 GUI as root; enforces kvm/libvirt groups.
          </li>
          <li className="border-b border-[var(--border-hairline)] pb-2.5">
            Allowlists verified HTTPS vendor domains for every Application Center link.
          </li>
        </ul>
      </section>

      {/* Command Reference */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Ubuntu 26.04.1 LTS (resolute) Terminal Reference
          </h2>
        </div>

        {[
          { label: '1. Install KVM, libvirt, OVMF, swtpm, SPICE, and FreeRDP 3', cmd: UBUNTU_INSTALL_COMMAND },
          { label: '2. Enable libvirtd and add your user to kvm & libvirt', cmd: UBUNTU_GROUP_COMMAND },
          { label: '3. Create PEP 668 virtualenv for PySide6', cmd: UBUNTU_VENV_COMMAND },
        ].map((item) => (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-muted)]">{item.label}</span>
              <button
                type="button"
                onClick={() => handleCopy(item.label, item.cmd)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <pre className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs font-mono-data text-[var(--text-secondary)] overflow-x-auto">
              {item.cmd}
            </pre>
          </div>
        ))}
      </section>

      {/* About & Official Resources */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <WinShellLogo className="h-11 w-11 shrink-0" />
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              WinShell 11 Pro
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Apache-2.0 · Ubuntu 26.04.1 LTS (resolute) & 24.04 LTS · Python 3 · PySide6 · KVM/libvirt
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--accent)]">
          <a href={OFFICIAL_MICROSOFT_ISO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
            Windows 11 ISO <ExternalLink className="h-3 w-3" />
          </a>
          <a href={OFFICIAL_VIRTIO_WIN_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
            VirtIO Drivers <ExternalLink className="h-3 w-3" />
          </a>
          <a href={OFFICIAL_SPICE_GUEST_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
            SPICE Guest Tools <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </section>
    </div>
  );
}
