import JSZip from 'jszip';
import { DEFAULT_VM_CONFIG, INITIAL_APP_CATALOG, INITIAL_SHARED_FOLDERS } from '../shared/catalog.ts';
import type { BundleConfigPayload, BundleFileMeta, BundleManifest } from '../shared/types.ts';
import { buildCoreFiles } from './bundleCoreTemplates.ts';
import { buildPackagingAndTestFiles } from './bundlePackagingTemplates.ts';
import { buildServiceAndDbFiles } from './bundleServiceTemplates.ts';
import { buildUiAndAssetFiles } from './bundleUiTemplates.ts';

const ROOT_FOLDER = 'winshell11';

const FILE_DESCRIPTIONS: Record<string, string> = {
  'install.sh': 'One-step Ubuntu 26.04.1 LTS (resolute) / 24.04 installer configuring direct Windows 11 Pro launch.',
  'main.py': 'Entry point opening Windows 11 Pro directly (--direct-win11) or Control Center (--manager).',
  'requirements.txt': 'Python GUI dependency installed inside a PEP 668 virtual environment.',
  'README.md': 'Ubuntu 26.04.1 LTS (resolute) / 24.04 LTS setup, testing, and .deb build guide.',
  'LICENSE': 'Apache-2.0 software license.',
  'core/system_checker.py': 'Inspects Ubuntu release, VT-x/AMD-V flags, /dev/kvm, RAM, storage, groups, and APT packages.',
  'core/libvirt_manager.py': 'Validates inputs and generates Windows 11 Pro Q35 + UEFI + Secure Boot + TPM 2.0 XML.',
  'core/vm_manager.py': 'High-level lifecycle orchestration (provision, start, graceful stop, force stop, restart).',
  'core/windows_manager.py': 'Stream SHA-256 ISO checksum verifier with minimum size checks.',
  'core/resource_monitor.py': 'Real /proc/meminfo, /proc/loadavg, and disk usage sampler.',
  'core/integration_manager.py': 'SPICE virt-viewer launcher and FreeRDP 3 client detector.',
  'core/app_detector.py': 'Verifies genuine Windows executables inside the VM via qemu-guest-agent and handles Chrome/Edge/Store diagnostics.',
  'services/clipboard.py': 'Clipboard sharing policy validator and FreeRDP flag helper.',
  'services/shared_folders.py': 'Safe SPICE WebDAV shared path validator blocking critical root directories.',
  'services/app_launcher.py': 'FreeRDP 3 RemoteApp command builder and .desktop shortcut writer (no password storage).',
  'services/download_manager.py': 'HTTPS official-vendor domain allowlist verifier.',
  'database/database.py': 'SQLite persistence layer seeded with your current VM defaults, folders, and apps.',
  'ui/main_window.py': 'PySide6 sidebar navigation window shell with live dark/light theme toggle.',
  'ui/dashboard.py': 'PySide6 control center with VM power controls, SPICE launch, and host metrics.',
  'ui/setup_wizard.py': 'PySide6 compatibility checker displaying recommended VM allocations.',
  'ui/app_center.py': 'PySide6 verified official software launcher honoring HTTPS domain allowlist.',
  'ui/settings.py': 'PySide6 hardware defaults and clipboard policy editor persisted in SQLite.',
  'assets/themes/dark_mica.qss': 'Qt stylesheet matching the Dark Mica Fluent palette.',
  'assets/themes/light_mica.qss': 'Qt stylesheet matching the Light Mica Fluent palette.',
  'assets/icons/winshell11.svg': 'Scalable vector application icon installed into hicolor icons.',
  'scripts/install_ubuntu24.sh': 'Safe APT + PEP 668 virtualenv installer for Ubuntu 26.04 / 24.04 LTS.',
  'packaging/desktop/winshell11.desktop': 'Ubuntu application menu launcher definition.',
  'packaging/debian/DEBIAN/control': 'Debian binary package metadata and APT dependencies.',
  'packaging/debian/DEBIAN/postinst': 'Post-install hook enabling libvirtd and adding user to kvm/libvirt groups.',
  'packaging/debian/build_deb.sh': 'Standalone dpkg-deb builder producing winshell11_1.0.0_amd64.deb.',
  'tests/test_winshell.py': 'Automated Python unittest suite validating security rules, XML, and SQLite.',
};

function detectGroup(filePath: string): BundleFileMeta['group'] {
  if (filePath.startsWith('ui/')) return 'ui';
  if (filePath.startsWith('core/')) return 'core';
  if (filePath.startsWith('services/')) return 'services';
  if (filePath.startsWith('database/')) return 'database';
  if (filePath.startsWith('assets/')) return 'assets';
  if (filePath.startsWith('tests/')) return 'tests';
  if (filePath.startsWith('packaging/')) return 'packaging';
  if (filePath.startsWith('scripts/')) return 'scripts';
  return 'root';
}

function detectLanguage(filePath: string): string {
  if (filePath.endsWith('.py')) return 'python';
  if (filePath.endsWith('.sh')) return 'bash';
  if (filePath.endsWith('.qss')) return 'css';
  if (filePath.endsWith('.md')) return 'markdown';
  if (filePath.endsWith('.svg')) return 'xml';
  if (filePath.endsWith('.desktop') || filePath.endsWith('control')) return 'ini';
  return 'text';
}

export function sanitizeBundleConfig(raw: Partial<BundleConfigPayload> | undefined): BundleConfigPayload {
  const vmName =
    typeof raw?.vmName === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,48}$/.test(raw.vmName)
      ? raw.vmName
      : DEFAULT_VM_CONFIG.name;

  const cpuCores = Number.isInteger(raw?.cpuCores)
    ? Math.max(2, Math.min(64, Number(raw?.cpuCores)))
    : DEFAULT_VM_CONFIG.cpuCores;

  const ramGb = Number.isInteger(raw?.ramGb)
    ? Math.max(4, Math.min(256, Number(raw?.ramGb)))
    : DEFAULT_VM_CONFIG.ramGb;

  const diskGb = Number.isInteger(raw?.diskGb)
    ? Math.max(64, Math.min(2000, Number(raw?.diskGb)))
    : DEFAULT_VM_CONFIG.diskGb;

  const graphicsMode =
    raw?.graphicsMode === 'qxl' || raw?.graphicsMode === 'spice-gl' || raw?.graphicsMode === 'virtio'
      ? raw.graphicsMode
      : DEFAULT_VM_CONFIG.graphicsMode;

  const networkMode =
    raw?.networkMode === 'bridge' || raw?.networkMode === 'nat'
      ? raw.networkMode
      : DEFAULT_VM_CONFIG.networkMode;

  const clipboardMode =
    raw?.clipboardMode === 'bidirectional' ||
    raw?.clipboardMode === 'host-to-guest' ||
    raw?.clipboardMode === 'guest-to-host' ||
    raw?.clipboardMode === 'disabled'
      ? raw.clipboardMode
      : DEFAULT_VM_CONFIG.clipboardMode;

  const displayMode =
    raw?.displayMode === 'seamless' || raw?.displayMode === 'windowed' || raw?.displayMode === 'fullscreen'
      ? raw.displayMode
      : DEFAULT_VM_CONFIG.displayMode;

  const bridgeInterface =
    typeof raw?.bridgeInterface === 'string' && /^[a-zA-Z0-9_-]{2,20}$/.test(raw.bridgeInterface)
      ? raw.bridgeInterface
      : DEFAULT_VM_CONFIG.bridgeInterface;

  const safeString = (val: unknown, fallback: string) =>
    typeof val === 'string' && val.trim().length > 0 && !val.includes('..') && !val.includes('\n')
      ? val.trim().slice(0, 180)
      : fallback;

  const sharedFolders = Array.isArray(raw?.sharedFolders)
    ? raw.sharedFolders.slice(0, 20).map((f, idx) => ({
        id: safeString(f?.id, `sf-${idx}`),
        hostPath: safeString(f?.hostPath, '~/Documents/WinShellShared'),
        guestLabel: safeString(f?.guestLabel, `Shared-${idx + 1}`),
        accessMode: f?.accessMode === 'read-only' ? ('read-only' as const) : ('read-write' as const),
        enabled: Boolean(f?.enabled),
      }))
    : INITIAL_SHARED_FOLDERS;

  const apps = Array.isArray(raw?.apps)
    ? raw.apps.slice(0, 40).map((a) => ({
        id: safeString(a?.id, 'custom-app').toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
        name: safeString(a?.name, 'Windows App'),
        category: a?.category ?? 'Utilities',
        executablePath: safeString(a?.executablePath, 'C:\\Windows\\System32\\notepad.exe'),
        defaultArgs: typeof a?.defaultArgs === 'string' ? a.defaultArgs.slice(0, 120) : '',
        officialUrl:
          typeof a?.officialUrl === 'string' && a.officialUrl.startsWith('https://')
            ? a.officialUrl.slice(0, 240)
            : 'https://apps.microsoft.com/',
        shortcutEnabled: Boolean(a?.shortcutEnabled),
        seamlessSupported: a?.seamlessSupported ?? true,
      }))
    : INITIAL_APP_CATALOG.map((a) => ({
        id: a.id,
        name: a.name,
        category: a.category,
        executablePath: a.executablePath,
        defaultArgs: a.defaultArgs,
        officialUrl: a.officialUrl,
        shortcutEnabled: a.shortcutEnabled,
        seamlessSupported: a.seamlessSupported,
      }));

  const startupMode =
    raw?.startupMode === 'windowed-win11' || raw?.startupMode === 'manager' || raw?.startupMode === 'direct-win11'
      ? raw.startupMode
      : DEFAULT_VM_CONFIG.startupMode;

  const integrationMode =
    raw?.integrationMode === 'spice-desktop' || raw?.integrationMode === 'remoteapp'
      ? raw.integrationMode
      : DEFAULT_VM_CONFIG.integrationMode;

  const usbRules = Array.isArray(raw?.usbRules)
    ? raw.usbRules.slice(0, 20).map((r, idx) => ({
        id: safeString(r?.id, `usb-${idx}`),
        label: safeString(r?.label, 'USB Device'),
        vendorId: /^[0-9a-fA-F]{4}$/.test(r?.vendorId ?? '') ? r.vendorId.toLowerCase() : '0000',
        productId: /^[0-9a-fA-F]{4}$/.test(r?.productId ?? '') ? r.productId.toLowerCase() : '0000',
        enabled: Boolean(r?.enabled),
      }))
    : DEFAULT_VM_CONFIG.usbRules;

  return {
    vmName,
    cpuCores,
    ramGb,
    diskGb,
    diskPath: safeString(raw?.diskPath, DEFAULT_VM_CONFIG.diskPath),
    isoPath: safeString(raw?.isoPath, DEFAULT_VM_CONFIG.isoPath),
    displayResolution: safeString(raw?.displayResolution, DEFAULT_VM_CONFIG.displayResolution),
    graphicsMode,
    networkMode,
    bridgeInterface,
    clipboardMode,
    displayMode,
    startupMode,
    notificationsEnabled: raw?.notificationsEnabled ?? DEFAULT_VM_CONFIG.notificationsEnabled,
    integrationMode,
    autoExportShortcuts: raw?.autoExportShortcuts ?? DEFAULT_VM_CONFIG.autoExportShortcuts,
    secureBootEnabled: raw?.secureBootEnabled ?? true,
    tpm2Enabled: raw?.tpm2Enabled ?? true,
    usbRules,
    sharedFolders,
    apps,
  };
}

export function generateBundleFiles(rawConfig?: Partial<BundleConfigPayload>): Record<string, string> {
  const cfg = sanitizeBundleConfig(rawConfig);
  return {
    ...buildPackagingAndTestFiles(cfg),
    ...buildServiceAndDbFiles(cfg),
    ...buildCoreFiles(cfg),
    ...buildUiAndAssetFiles(cfg),
  };
}

export function buildBundleManifest(files: Record<string, string>): BundleManifest {
  const entries: BundleFileMeta[] = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([filePath, content]) => ({
      path: filePath,
      group: detectGroup(filePath),
      language: detectLanguage(filePath),
      bytes: Buffer.byteLength(content, 'utf8'),
      lines: content.split('\n').length,
      description: FILE_DESCRIPTIONS[filePath] ?? 'Project module file.',
    }));

  return {
    rootFolder: ROOT_FOLDER,
    generatedAt: new Date().toISOString(),
    totalFiles: entries.length,
    totalBytes: entries.reduce((sum, f) => sum + f.bytes, 0),
    totalLines: entries.reduce((sum, f) => sum + f.lines, 0),
    files: entries,
  };
}

export async function createBundleZipBuffer(files: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder(ROOT_FOLDER);
  if (!root) {
    throw new Error('Failed to initialize ZIP root folder.');
  }
  for (const [filePath, content] of Object.entries(files)) {
    const isExecutable = filePath.endsWith('.sh') || filePath.endsWith('/postinst');
    root.file(filePath, content, {
      unixPermissions: isExecutable ? '755' : '644',
    });
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', platform: 'UNIX' });
}
