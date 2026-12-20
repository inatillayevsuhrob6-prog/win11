export type ThemeMode = 'dark' | 'light';

export type NavSection =
  | 'dashboard'
  | 'wizard'
  | 'apps'
  | 'shared'
  | 'settings'
  | 'bundle'
  | 'help';

export type VmRuntimeState =
  | 'stopped'
  | 'starting'
  | 'running'
  | 'restarting'
  | 'stopping';

export type VmInstallState = 'unconfigured' | 'installing' | 'ready';

export type DisplayMode = 'seamless' | 'windowed' | 'fullscreen';

export type GraphicsMode = 'virtio' | 'qxl' | 'spice-gl';

export type NetworkMode = 'nat' | 'bridge';

export type ClipboardMode =
  | 'bidirectional'
  | 'host-to-guest'
  | 'guest-to-host'
  | 'disabled';

export type AppCategory =
  | 'Browsers'
  | 'Office'
  | 'Development'
  | 'Graphics and Design'
  | 'Multimedia'
  | 'Communication'
  | 'Games'
  | 'Utilities';

export type InstallerType = 'Store' | 'EXE' | 'MSI';

export type StartupMode = 'direct-win11' | 'windowed-win11' | 'manager';

export type IntegrationMode = 'remoteapp' | 'spice-desktop';

export interface UsbRule {
  id: string;
  label: string;
  vendorId: string;
  productId: string;
  enabled: boolean;
}

export interface VmConfig {
  name: string;
  installState: VmInstallState;
  cpuCores: number;
  ramGb: number;
  diskGb: number;
  diskPath: string;
  isoPath: string;
  displayResolution: string;
  graphicsMode: GraphicsMode;
  networkMode: NetworkMode;
  bridgeInterface: string;
  uefiEnabled: boolean;
  secureBootEnabled: boolean;
  tpm2Enabled: boolean;
  displayMode: DisplayMode;
  clipboardMode: ClipboardMode;
  startupMode: StartupMode;
  notificationsEnabled: boolean;
  integrationMode: IntegrationMode;
  autoExportShortcuts: boolean;
  usbRules: UsbRule[];
}

export interface HostProfile {
  id: string;
  label: string;
  description: string;
  ubuntuVersion: string;
  kernel: string;
  cpuModel: string;
  cpuThreads: number;
  virtualizationFlag: 'vmx' | 'svm' | 'none';
  ramGb: number;
  freeStorageGb: number;
  kvmAvailable: boolean;
  libvirtActive: boolean;
  inKvmGroup: boolean;
  inLibvirtGroup: boolean;
  installedPackages: string[];
}

export interface AppCatalogEntry {
  id: string;
  name: string;
  publisher: string;
  category: AppCategory;
  description: string;
  officialUrl: string;
  verifiedDomain: string;
  installerType: InstallerType;
  executablePath: string;
  defaultArgs: string;
  installed: boolean;
  builtIn?: boolean;
  shortcutEnabled: boolean;
  seamlessSupported: boolean;
  uninstallHint?: string;
  compatibilityNote?: string;
}

export interface SharedFolderEntry {
  id: string;
  hostPath: string;
  guestLabel: string;
  accessMode: 'read-write' | 'read-only';
  enabled: boolean;
}

export interface SnapshotEntry {
  id: string;
  label: string;
  description: string;
  createdAt: string;
  sizeGb: number;
  vmState: 'shutoff' | 'running';
  parentLabel: string;
}

export interface TelemetryPoint {
  time: string;
  cpu: number;
  ram: number;
  diskIo: number;
  netMbps: number;
}

export interface BundleFileMeta {
  path: string;
  group: 'root' | 'ui' | 'core' | 'services' | 'database' | 'assets' | 'tests' | 'packaging' | 'scripts';
  language: string;
  bytes: number;
  lines: number;
  description: string;
}

export interface BundleManifest {
  rootFolder: string;
  generatedAt: string;
  totalFiles: number;
  totalBytes: number;
  totalLines: number;
  files: BundleFileMeta[];
}

export interface BundleConfigPayload {
  vmName: string;
  cpuCores: number;
  ramGb: number;
  diskGb: number;
  diskPath: string;
  isoPath: string;
  displayResolution: string;
  graphicsMode: GraphicsMode;
  networkMode: NetworkMode;
  bridgeInterface: string;
  clipboardMode: ClipboardMode;
  displayMode: DisplayMode;
  startupMode: StartupMode;
  notificationsEnabled: boolean;
  integrationMode: IntegrationMode;
  autoExportShortcuts: boolean;
  secureBootEnabled: boolean;
  tpm2Enabled: boolean;
  usbRules: UsbRule[];
  sharedFolders: SharedFolderEntry[];
  apps: Array<{
    id: string;
    name: string;
    category: AppCategory;
    executablePath: string;
    defaultArgs: string;
    officialUrl: string;
    shortcutEnabled: boolean;
    seamlessSupported: boolean;
  }>;
}
