import type {
  AppCatalogEntry,
  BundleConfigPayload,
  SharedFolderEntry,
  SnapshotEntry,
  ThemeMode,
  VmConfig,
} from '../../shared/types.ts';

const STORAGE_KEY = 'winshell11_state_v1';

export interface PersistedState {
  theme: ThemeMode;
  hostProfileId: string;
  wizardStep: number;
  wizardCompleted: boolean;
  vmConfig: VmConfig;
  sharedFolders: SharedFolderEntry[];
  snapshots: SnapshotEntry[];
  apps: AppCatalogEntry[];
}

export function loadPersistedState(): Partial<PersistedState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing contexts.
  }
}

export function clearPersistedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function buildDomainXmlPreview(cfg: VmConfig): string {
  const safeName = cfg.name.replace(/[^a-zA-Z0-9_-]/g, '-');
  const ramMiB = cfg.ramGb * 1024;
  const graphicsModel = cfg.graphicsMode === 'spice-gl' ? 'virtio' : cfg.graphicsMode;
  const accel = cfg.graphicsMode === 'spice-gl' ? 'yes' : 'no';
  const netBlock =
    cfg.networkMode === 'bridge'
      ? `    <interface type="bridge">
      <source bridge="${cfg.bridgeInterface}"/>
      <model type="virtio"/>
    </interface>`
      : `    <interface type="network">
      <source network="default"/>
      <model type="virtio"/>
    </interface>`;

  return `<domain type="kvm">
  <name>${safeName}</name>
  <memory unit="MiB">${ramMiB}</memory>
  <vcpu placement="static">${cfg.cpuCores}</vcpu>
  <os>
    <type arch="x86_64" machine="q35">hvm</type>
    <loader readonly="yes"${cfg.secureBootEnabled ? ' secure="yes"' : ''} type="pflash">/usr/share/OVMF/OVMF_CODE_4M.ms.fd</loader>
    <nvram template="/usr/share/OVMF/OVMF_VARS_4M.ms.fd">/var/lib/libvirt/qemu/nvram/${safeName}_VARS.fd</nvram>
  </os>
  <features>
    <acpi/><apic/><smm state="on"/>
    <hyperv mode="custom"><relaxed state="on"/><vapic state="on"/><spinlocks state="on" retries="8191"/></hyperv>
  </features>
  <devices>
    <disk type="file" device="disk">
      <driver name="qemu" type="qcow2" cache="writeback" discard="unmap"/>
      <source file="${cfg.diskPath}"/>
      <target dev="vda" bus="virtio"/>
    </disk>
${netBlock}
    <graphics type="spice" autoport="yes" listen="127.0.0.1">
      <gl enable="${accel}"/>
    </graphics>
    <video>
      <model type="${graphicsModel}" heads="1" primary="yes"><acceleration accel3d="${accel}"/></model>
    </video>
    <channel type="spiceport">
      <source channel="org.spice-space.webdav.0"/>
      <target type="virtio" name="org.spice-space.webdav.0"/>
    </channel>${
      cfg.tpm2Enabled
        ? `
    <tpm model="tpm-crb"><backend type="emulator" version="2.0"/></tpm>`
        : ''
    }
  </devices>
</domain>`;
}

export function buildDesktopEntryFile(
  app: AppCatalogEntry,
  vmHostIp: string,
  clipboardMode: string,
  vmName = 'winshell-win11-pro'
): string {
  if (!app.seamlessSupported) {
    return `[Desktop Entry]
Type=Application
Name=${app.name} (Windows 11 Desktop)
Comment=Opens full Windows 11 Pro desktop via SPICE because ${app.name} runs best in full desktop mode
Exec=virt-viewer --connect qemu:///system --attach ${vmName}
Icon=winshell11
Terminal=false
Categories=Utility;
StartupNotify=true
`;
  }

  const clipFlag = clipboardMode === 'disabled' ? '-clipboard' : '+clipboard';
  const appSpec = app.defaultArgs.trim()
    ? `||program:${app.executablePath},cmd:${app.defaultArgs.trim()}`
    : `||program:${app.executablePath}`;

  return `[Desktop Entry]
Type=Application
Name=${app.name} (Windows 11)
Comment=Launch ${app.name} via WinShell 11 Pro FreeRDP 3 RemoteApp
Exec=xfreerdp3 /v:${vmHostIp} /dynamic-resolution /floatbar:sticky:off,default:visible,show:always ${clipFlag} /cert:tofu /app:"${appSpec}"
Icon=winshell11
Terminal=false
Categories=Utility;
StartupNotify=true
`;
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildBundlePayload(
  vmConfig: VmConfig,
  sharedFolders: SharedFolderEntry[],
  apps: AppCatalogEntry[]
): BundleConfigPayload {
  return {
    vmName: vmConfig.name,
    cpuCores: vmConfig.cpuCores,
    ramGb: vmConfig.ramGb,
    diskGb: vmConfig.diskGb,
    diskPath: vmConfig.diskPath,
    isoPath: vmConfig.isoPath,
    displayResolution: vmConfig.displayResolution,
    graphicsMode: vmConfig.graphicsMode,
    networkMode: vmConfig.networkMode,
    bridgeInterface: vmConfig.bridgeInterface,
    clipboardMode: vmConfig.clipboardMode,
    displayMode: vmConfig.displayMode,
    startupMode: vmConfig.startupMode,
    notificationsEnabled: vmConfig.notificationsEnabled,
    integrationMode: vmConfig.integrationMode,
    autoExportShortcuts: vmConfig.autoExportShortcuts,
    secureBootEnabled: vmConfig.secureBootEnabled,
    tpm2Enabled: vmConfig.tpm2Enabled,
    usbRules: vmConfig.usbRules,
    sharedFolders,
    apps: apps.map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      executablePath: a.executablePath,
      defaultArgs: a.defaultArgs,
      officialUrl: a.officialUrl,
      shortcutEnabled: a.shortcutEnabled,
      seamlessSupported: a.seamlessSupported,
    })),
  };
}

export function recommendFromHost(cpuThreads: number, ramGb: number, freeStorageGb: number) {
  const cpuCores = Math.max(2, Math.min(Math.floor(cpuThreads / 2), 8));
  const recRam = ramGb <= 8 ? 4 : Math.max(4, Math.min(Math.floor(ramGb / 2), 16));
  const diskGb = freeStorageGb < 120 ? 64 : Math.min(120, Math.max(64, Math.floor(freeStorageGb * 0.45)));
  return { cpuCores, ramGb: recRam, diskGb };
}

export function isForbiddenSharedPath(rawPath: string): string | null {
  const trimmed = rawPath.trim();
  if (!trimmed) return 'Please provide a valid Ubuntu directory path.';
  if (trimmed.includes('..')) return 'Parent directory traversal ("..") is not permitted.';
  const normalized = trimmed.replace(/\/+$/, '') || '/';
  const blocked = new Set(['/', '/boot', '/etc', '/proc', '/sys', '/dev', '/usr', '/var', '/bin', '/sbin']);
  if (blocked.has(normalized)) {
    return `Sharing protected system path "${normalized}" is blocked for security.`;
  }
  if (!trimmed.startsWith('~/') && !trimmed.startsWith('/home/') && !trimmed.startsWith('/mnt/') && !trimmed.startsWith('/media/')) {
    return 'Choose a directory under ~/, /home/, /mnt/, or /media/.';
  }
  return null;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
