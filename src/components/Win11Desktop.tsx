import {
  Folder,
  AppWindow,
  ListChecks,
  FolderSync,
  Settings,
  Package,
  HelpCircle,
  FileCode2,
  Sun,
  Moon,
  Wifi,
  Volume2,
  VolumeX,
  Search,
  Download,
  Trash2,
  Bell,
  BellOff,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type {
  AppCatalogEntry,
  AppCategory,
  BundleConfigPayload,
  ClipboardMode,
  DisplayMode,
  HostProfile,
  SharedFolderEntry,
  SnapshotEntry,
  TelemetryPoint,
  ThemeMode,
  VmConfig,
  VmRuntimeState,
} from '../../shared/types.ts';
import { AppCenterView } from './AppCenterView.tsx';
import { BundleExporterView } from './BundleExporterView.tsx';
import { DashboardView } from './DashboardView.tsx';
import { FileExplorerView, type ExplorerLocation } from './FileExplorerView.tsx';
import { HelpSecurityView } from './HelpSecurityView.tsx';
import {
  ChromeBrandIcon,
  EdgeBrandIcon,
  GamesBrandIcon,
  StoreBrandIcon,
  TelegramBrandIcon,
  VSCodeBrandIcon,
  Win11VmIcon,
  WinShellLogo,
} from './Icons.tsx';
import { SettingsView } from './SettingsView.tsx';
import { SetupWizardView } from './SetupWizardView.tsx';
import { SharedFilesView } from './SharedFilesView.tsx';
import { Win11StartMenu, type DesktopWindowId } from './Win11StartMenu.tsx';
import { Win11Window, type SnapPreset, type WindowBounds } from './Win11Window.tsx';

const DARK_HERO_URL = '/src/assets/images/winshell_dark_mica_hero_1797753339606.jpg';
const LIGHT_HERO_URL = '/src/assets/images/winshell_light_mica_hero_1797753337311.jpg';

interface WindowState {
  id: DesktopWindowId;
  minimized: boolean;
  maximized: boolean;
  zIndex: number;
  bounds: WindowBounds;
}

const WINDOW_META: Record<
  DesktopWindowId,
  { title: string; shortLabel: string; icon: ReactNode; defaultSize: { w: number; h: number } }
> = {
  explorer: {
    title: 'File Explorer',
    shortLabel: 'File Explorer',
    icon: <Folder className="h-4 w-4 text-[#f59e0b]" />,
    defaultSize: { w: 920, h: 560 },
  },
  apps: {
    title: 'Application Center',
    shortLabel: 'App Center',
    icon: <AppWindow className="h-4 w-4 text-[#4f8bff]" />,
    defaultSize: { w: 1060, h: 640 },
  },
  control: {
    title: 'WinShell 11 Pro Control Center',
    shortLabel: 'WinShell VM',
    icon: <Win11VmIcon className="h-4 w-4" />,
    defaultSize: { w: 1120, h: 680 },
  },
  wizard: {
    title: 'First-Run Setup Wizard',
    shortLabel: 'Setup Wizard',
    icon: <ListChecks className="h-4 w-4 text-[#22c55e]" />,
    defaultSize: { w: 1020, h: 640 },
  },
  shared: {
    title: 'Shared Files & Clipboard',
    shortLabel: 'Shared Files',
    icon: <FolderSync className="h-4 w-4 text-[#a78bfa]" />,
    defaultSize: { w: 980, h: 620 },
  },
  settings: {
    title: 'Windows & VM Settings',
    shortLabel: 'Settings',
    icon: <Settings className="h-4 w-4 text-[#94a3b8]" />,
    defaultSize: { w: 1040, h: 650 },
  },
  bundle: {
    title: 'Ubuntu Bundle & install.sh',
    shortLabel: 'Ubuntu Bundle',
    icon: <Package className="h-4 w-4 text-[#60a5fa]" />,
    defaultSize: { w: 1100, h: 660 },
  },
  help: {
    title: 'Help, Security & About',
    shortLabel: 'Help & Security',
    icon: <HelpCircle className="h-4 w-4 text-[#fbbf24]" />,
    defaultSize: { w: 960, h: 620 },
  },
};

type DesktopIconItem =
  | {
      kind: 'window';
      id: DesktopWindowId;
      label: string;
      icon: ReactNode;
      explorerTab?: ExplorerLocation;
      appCategory?: 'All' | AppCategory;
    }
  | {
      kind: 'app';
      appId: 'google-chrome' | 'ms-edge' | 'ms-store' | 'telegram-win' | 'vscode';
      label: string;
      icon: ReactNode;
    }
  | { kind: 'action'; key: 'install' | 'bundle'; label: string; icon: ReactNode };

// Preserves the existing WinShell 11 desktop icon grid ordering & visual style
const DESKTOP_ICONS: DesktopIconItem[] = [
  { kind: 'window', id: 'control', label: 'WinShell VM', icon: <Win11VmIcon className="h-8 w-8 drop-shadow" /> },
  { kind: 'window', id: 'explorer', explorerTab: 'home', label: 'File Explorer', icon: <Folder className="h-8 w-8 text-[#f59e0b] drop-shadow" /> },
  { kind: 'window', id: 'explorer', explorerTab: 'downloads', label: 'Downloads', icon: <Download className="h-8 w-8 text-[#34d399] drop-shadow" /> },
  { kind: 'window', id: 'explorer', explorerTab: 'recycle', label: 'Recycle Bin', icon: <Trash2 className="h-8 w-8 text-[#cbd5e1] drop-shadow" /> },

  { kind: 'window', id: 'shared', label: 'Shared Files', icon: <FolderSync className="h-8 w-8 text-[#a78bfa] drop-shadow" /> },
  { kind: 'window', id: 'settings', label: 'Settings', icon: <Settings className="h-8 w-8 text-[#cbd5e1] drop-shadow" /> },
  { kind: 'window', id: 'wizard', label: 'Setup Wizard', icon: <ListChecks className="h-8 w-8 text-[#22c55e] drop-shadow" /> },
  { kind: 'window', id: 'apps', appCategory: 'All', label: 'App Center', icon: <AppWindow className="h-8 w-8 text-[#4f8bff] drop-shadow" /> },

  { kind: 'app', appId: 'google-chrome', label: 'Google Chrome', icon: <ChromeBrandIcon className="h-8 w-8 drop-shadow" /> },
  { kind: 'app', appId: 'ms-store', label: 'Microsoft Store', icon: <StoreBrandIcon className="h-8 w-8 drop-shadow" /> },
  { kind: 'window', id: 'apps', appCategory: 'Games', label: 'Games', icon: <GamesBrandIcon className="h-8 w-8 drop-shadow" /> },
  { kind: 'action', key: 'install', label: 'install.sh', icon: <FileCode2 className="h-8 w-8 text-[#60a5fa] drop-shadow" /> },

  { kind: 'app', appId: 'ms-edge', label: 'Microsoft Edge', icon: <EdgeBrandIcon className="h-8 w-8 drop-shadow" /> },
  { kind: 'app', appId: 'telegram-win', label: 'Telegram', icon: <TelegramBrandIcon className="h-8 w-8 drop-shadow" /> },
  { kind: 'app', appId: 'vscode', label: 'VS Code', icon: <VSCodeBrandIcon className="h-8 w-8 drop-shadow" /> },
];

const TASKBAR_WINDOWS: DesktopWindowId[] = ['explorer', 'control', 'apps', 'settings', 'bundle'];

const TASKBAR_QUICK_APPS: Array<{
  appId: 'ms-edge' | 'google-chrome' | 'ms-store' | 'telegram-win' | 'vscode';
  label: string;
  icon: ReactNode;
}> = [
  { appId: 'ms-edge', label: 'Microsoft Edge', icon: <EdgeBrandIcon className="h-5 w-5" /> },
  { appId: 'google-chrome', label: 'Google Chrome', icon: <ChromeBrandIcon className="h-5 w-5" /> },
  { appId: 'ms-store', label: 'Microsoft Store', icon: <StoreBrandIcon className="h-5 w-5" /> },
  { appId: 'telegram-win', label: 'Telegram', icon: <TelegramBrandIcon className="h-5 w-5" /> },
  { appId: 'vscode', label: 'VS Code', icon: <VSCodeBrandIcon className="h-5 w-5" /> },
];

interface Win11DesktopProps {
  theme: ThemeMode;
  vmConfig: VmConfig;
  vmState: VmRuntimeState;
  hostProfile: HostProfile;
  wizardStep: number;
  wizardCompleted: boolean;
  telemetry: TelemetryPoint[];
  sharedFolders: SharedFolderEntry[];
  snapshots: SnapshotEntry[];
  apps: AppCatalogEntry[];
  bundlePayload: BundleConfigPayload;
  isDownloading: boolean;
  isDownloadingInstall: boolean;
  onToggleTheme: () => void;
  onStartVm: () => void;
  onStopVm: () => void;
  onRestartVm: () => void;
  onDisplayModeChange: (mode: DisplayMode) => void;
  onStepChange: (step: number) => void;
  onSelectHostProfile: (id: string) => void;
  onUpdateVmConfig: (patch: Partial<VmConfig>) => void;
  onCompleteWizard: () => void;
  onToggleInstalled: (id: string) => void;
  onToggleShortcut: (id: string) => void;
  onUpdateAppArgs: (id: string, exec: string, args: string) => void;
  onAddFolder: (entry: Omit<SharedFolderEntry, 'id'>) => void;
  onToggleFolder: (id: string) => void;
  onDeleteFolder: (id: string) => void;
  onChangeClipboardMode: (mode: ClipboardMode) => void;
  onToggleUsbRule: (id: string) => void;
  onCreateSnapshot: (label: string, desc: string) => void;
  onRestoreSnapshot: (id: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onResetWorkspace: () => void;
  onDownloadBundle: () => void;
  onDownloadInstallSh: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

export function Win11Desktop(props: Win11DesktopProps) {
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [explorerTab, setExplorerTab] = useState<ExplorerLocation>('home');
  const [appCenterCategory, setAppCenterCategory] = useState<'All' | AppCategory>('All');
  const [appCenterSearch, setAppCenterSearch] = useState('');
  const [topZ, setTopZ] = useState(20);
  const [startOpen, setStartOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [volume, setVolume] = useState(72);
  const [muted, setMuted] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStartOpen(false);
        setTrayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openWindow = (
    id: DesktopWindowId,
    nextExplorerTab?: ExplorerLocation,
    nextAppCategory?: 'All' | AppCategory,
    nextAppSearch?: string
  ) => {
    setStartOpen(false);
    setTrayOpen(false);
    if (id === 'explorer' && nextExplorerTab) {
      setExplorerTab(nextExplorerTab);
    }
    if (id === 'apps') {
      if (nextAppCategory) setAppCenterCategory(nextAppCategory);
      setAppCenterSearch(nextAppSearch ?? '');
    }
    setTopZ((prev) => {
      const nextZ = prev + 1;
      setWindows((curr) => {
        const existing = curr.find((w) => w.id === id);
        if (existing) {
          return curr.map((w) =>
            w.id === id ? { ...w, minimized: false, zIndex: nextZ } : w
          );
        }
        const meta = WINDOW_META[id];
        const offset = (curr.length % 5) * 28;
        const x = Math.max(16, Math.round((window.innerWidth - meta.defaultSize.w) / 2) + offset);
        const y = Math.max(16, Math.round((window.innerHeight - 48 - meta.defaultSize.h) / 2) + offset);
        return [
          ...curr,
          {
            id,
            minimized: false,
            maximized: window.innerWidth < 768,
            zIndex: nextZ,
            bounds: { x, y, w: meta.defaultSize.w, h: meta.defaultSize.h },
          },
        ];
      });
      return nextZ;
    });
  };

  const openAppLauncher = (appId: string) => {
    setStartOpen(false);
    setTrayOpen(false);
    const found = props.apps.find((a) => a.id === appId);
    if (!found) {
      openWindow('apps', undefined, 'All', '');
      return;
    }
    openWindow('apps', undefined, 'All', found.name);
  };

  const focusWindow = (id: DesktopWindowId) => {
    setStartOpen(false);
    setTrayOpen(false);
    setTopZ((prev) => {
      const nextZ = prev + 1;
      setWindows((curr) =>
        curr.map((w) => (w.id === id ? { ...w, zIndex: nextZ, minimized: false } : w))
      );
      return nextZ;
    });
  };

  const toggleTaskbarApp = (id: DesktopWindowId) => {
    const existing = windows.find((w) => w.id === id);
    if (!existing) {
      openWindow(id);
      return;
    }
    const maxZ = Math.max(...windows.filter((w) => !w.minimized).map((w) => w.zIndex), 0);
    if (existing.minimized || existing.zIndex < maxZ) {
      focusWindow(id);
    } else {
      setWindows((curr) => curr.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
    }
  };

  const moveWindow = (id: DesktopWindowId, x: number, y: number) => {
    setWindows((curr) =>
      curr.map((w) => (w.id === id ? { ...w, bounds: { ...w.bounds, x, y } } : w))
    );
  };

  const snapWindow = (id: DesktopWindowId, preset: SnapPreset) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight - 48;
    const map: Record<SnapPreset, WindowBounds> = {
      'left-half': { x: 0, y: 0, w: Math.round(vw / 2), h: vh },
      'right-half': { x: Math.round(vw / 2), y: 0, w: Math.round(vw / 2), h: vh },
      'left-wide': { x: 0, y: 0, w: Math.round(vw * 0.66), h: vh },
      'right-narrow': { x: Math.round(vw * 0.66), y: 0, w: Math.round(vw * 0.34), h: vh },
    };
    setWindows((curr) =>
      curr.map((w) => (w.id === id ? { ...w, maximized: false, bounds: map[preset] } : w))
    );
  };

  const minimizeWindow = (id: DesktopWindowId) => {
    setWindows((curr) => curr.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
  };

  const toggleMaximize = (id: DesktopWindowId) => {
    setWindows((curr) => curr.map((w) => (w.id === id ? { ...w, maximized: !w.maximized } : w)));
  };

  const closeWindow = (id: DesktopWindowId) => {
    setWindows((curr) => curr.filter((w) => w.id !== id));
  };

  const showDesktop = () => {
    setStartOpen(false);
    setTrayOpen(false);
    const anyVisible = windows.some((w) => !w.minimized);
    setWindows((curr) => curr.map((w) => ({ ...w, minimized: anyVisible })));
  };

  const activeWindowId = windows
    .filter((w) => !w.minimized)
    .sort((a, b) => b.zIndex - a.zIndex)[0]?.id;

  const wallpaper = props.theme === 'dark' ? DARK_HERO_URL : LIGHT_HERO_URL;
  const timeStr = clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = clock.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' });

  const renderWindowContent = (id: DesktopWindowId) => {
    switch (id) {
      case 'explorer':
        return (
          <FileExplorerView
            initialLocation={explorerTab}
            vmConfig={props.vmConfig}
            sharedFolders={props.sharedFolders}
            onDownloadInstallSh={props.onDownloadInstallSh}
            onDownloadBundle={props.onDownloadBundle}
            onOpenSharedManager={() => openWindow('shared')}
            onOpenBundleExplorer={() => openWindow('bundle')}
            onNotify={props.onNotify}
          />
        );
      case 'control':
        return (
          <DashboardView
            theme={props.theme}
            vmConfig={props.vmConfig}
            vmState={props.vmState}
            hostProfile={props.hostProfile}
            telemetry={props.telemetry}
            sharedFolders={props.sharedFolders}
            apps={props.apps}
            onStart={props.onStartVm}
            onStop={props.onStopVm}
            onRestart={props.onRestartVm}
            onDisplayModeChange={props.onDisplayModeChange}
            onNavigate={(sec) => openWindow(sec === 'dashboard' ? 'control' : sec)}
            onDownloadBundle={props.onDownloadBundle}
          />
        );
      case 'wizard':
        return (
          <SetupWizardView
            step={props.wizardStep}
            hostProfile={props.hostProfile}
            vmConfig={props.vmConfig}
            wizardCompleted={props.wizardCompleted}
            onStepChange={props.onStepChange}
            onSelectHostProfile={props.onSelectHostProfile}
            onUpdateVmConfig={props.onUpdateVmConfig}
            onCompleteWizard={() => {
              props.onCompleteWizard();
              closeWindow('wizard');
            }}
            onNotify={props.onNotify}
          />
        );
      case 'apps':
        return (
          <AppCenterView
            initialCategory={appCenterCategory}
            initialSearch={appCenterSearch}
            apps={props.apps}
            clipboardMode={props.vmConfig.clipboardMode}
            vmName={props.vmConfig.name}
            onToggleInstalled={props.onToggleInstalled}
            onToggleShortcut={props.onToggleShortcut}
            onUpdateAppArgs={props.onUpdateAppArgs}
            onNotify={props.onNotify}
          />
        );
      case 'shared':
        return (
          <SharedFilesView
            folders={props.sharedFolders}
            clipboardMode={props.vmConfig.clipboardMode}
            onAddFolder={props.onAddFolder}
            onToggleFolder={props.onToggleFolder}
            onDeleteFolder={props.onDeleteFolder}
            onChangeClipboardMode={props.onChangeClipboardMode}
            onNotify={props.onNotify}
          />
        );
      case 'settings':
        return (
          <SettingsView
            theme={props.theme}
            vmConfig={props.vmConfig}
            hostProfile={props.hostProfile}
            snapshots={props.snapshots}
            onToggleTheme={props.onToggleTheme}
            onUpdateVmConfig={props.onUpdateVmConfig}
            onToggleUsbRule={props.onToggleUsbRule}
            onCreateSnapshot={props.onCreateSnapshot}
            onRestoreSnapshot={props.onRestoreSnapshot}
            onDeleteSnapshot={props.onDeleteSnapshot}
            onResetWorkspace={props.onResetWorkspace}
            onNotify={props.onNotify}
          />
        );
      case 'bundle':
        return (
          <BundleExporterView
            bundlePayload={props.bundlePayload}
            isDownloading={props.isDownloading}
            onDownloadBundle={props.onDownloadBundle}
            onNotify={props.onNotify}
          />
        );
      case 'help':
        return <HelpSecurityView onNotify={props.onNotify} />;
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden select-none bg-[var(--bg-canvas)]"
      onClick={() => {
        setStartOpen(false);
        setTrayOpen(false);
        setSelectedIcon(null);
      }}
    >
      {/* Full-bleed Windows 11 Pro vibrant blue Bloom wallpaper */}
      <div
        className={
          props.theme === 'dark'
            ? 'absolute inset-0 bg-[radial-gradient(ellipse_at_62%_42%,#2563eb_0%,#0f3a8c_32%,#071b44_66%,#030b1f_100%)]'
            : 'absolute inset-0 bg-[radial-gradient(ellipse_at_58%_38%,#93c5fd_0%,#60a5fa_28%,#dbeafe_66%,#eff6ff_100%)]'
        }
        aria-hidden="true"
      />
      {!bgFailed && (
        <img
          src={wallpaper}
          alt="Windows 11 Pro desktop wallpaper"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover ${
            props.theme === 'dark' ? 'opacity-45 mix-blend-screen' : 'opacity-55 mix-blend-multiply'
          }`}
        />
      )}
      <div
        className={
          props.theme === 'dark'
            ? 'absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(56,189,248,0.28),transparent_42%),radial-gradient(circle_at_28%_78%,rgba(37,99,235,0.26),transparent_48%)]'
            : 'absolute inset-0 bg-[radial-gradient(circle_at_68%_45%,rgba(255,255,255,0.35),transparent_45%)]'
        }
        aria-hidden="true"
      />

      {/* Crisp subtle right-side WinShell 11 Pro brand mark (matching attached reference) */}
      <div className="pointer-events-none hidden md:flex flex-col items-center gap-2 fixed right-16 top-1/2 -translate-y-1/2 z-[5] select-none">
        <Win11VmIcon className="h-16 w-16 drop-shadow-[0_12px_32px_rgba(37,99,235,0.55)]" />
        <p
          className={`font-display text-3xl font-semibold tracking-tight ${
            props.theme === 'dark'
              ? 'text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]'
              : 'text-[#0f172a] drop-shadow-[0_1px_8px_rgba(255,255,255,0.85)]'
          }`}
        >
          WinShell 11 Pro
        </p>
        <p
          className={`text-sm font-medium ${
            props.theme === 'dark' ? 'text-sky-200/85' : 'text-[#1e3a8a]/80'
          }`}
        >
          Windows 11 Pro on Ubuntu
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            props.onDownloadInstallSh();
          }}
          className="pointer-events-auto mt-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#0f2b66]/70 hover:bg-[#1d4ed8]/85 backdrop-blur-xl px-4 py-1.5 text-xs font-medium text-white shadow-lg transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Install on Ubuntu (install.sh)
        </button>
      </div>

      {/* Desktop Shortcut Grid — single click opens immediately */}
      <div className="relative z-10 p-4 grid grid-flow-col grid-rows-[repeat(auto-fill,92px)] auto-cols-[90px] gap-1.5 h-[calc(100vh-48px)] w-fit content-start">
        {DESKTOP_ICONS.map((item) => {
          const key =
            item.kind === 'window'
              ? `${item.id}-${item.explorerTab ?? item.appCategory ?? 'default'}`
              : item.kind === 'app'
                ? item.appId
                : item.key;
          const isSelected = selectedIcon === key;

          const activate = () => {
            setSelectedIcon(key);
            if (item.kind === 'window') {
              openWindow(item.id, item.explorerTab, item.appCategory);
            } else if (item.kind === 'app') {
              openAppLauncher(item.appId);
            } else if (item.key === 'install') {
              props.onDownloadInstallSh();
            } else {
              props.onDownloadBundle();
            }
          };

          return (
            <button
              key={key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                activate();
              }}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-lg p-2 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-white/20 ring-1 ring-white/35 backdrop-blur-sm'
                  : 'hover:bg-white/14'
              }`}
              title={`Open ${item.label}`}
              aria-label={`Open ${item.label}`}
            >
              {item.icon}
              <span
                className={`text-[11px] font-medium text-center leading-tight line-clamp-2 ${
                  props.theme === 'dark'
                    ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                    : 'text-[#111827] drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Draggable Floating Windows with Snap Layouts */}
      {windows.map(
        (win) =>
          !win.minimized && (
            <Win11Window
              key={win.id}
              id={win.id}
              title={WINDOW_META[win.id].title}
              icon={WINDOW_META[win.id].icon}
              bounds={win.bounds}
              zIndex={win.zIndex}
              active={activeWindowId === win.id}
              maximized={win.maximized}
              onFocus={() => focusWindow(win.id)}
              onMove={(x, y) => moveWindow(win.id, x, y)}
              onSnap={(preset) => snapWindow(win.id, preset)}
              onMinimize={() => minimizeWindow(win.id)}
              onToggleMaximize={() => toggleMaximize(win.id)}
              onClose={() => closeWindow(win.id)}
            >
              {renderWindowContent(win.id)}
            </Win11Window>
          )
      )}

      {/* Windows 11 Start Menu */}
      {startOpen && (
        <Win11StartMenu
          vmState={props.vmState}
          onOpenWindow={(id) => openWindow(id)}
          onOpenAppLauncher={(appId) => openAppLauncher(appId)}
          onDownloadInstallSh={props.onDownloadInstallSh}
          onDownloadBundle={props.onDownloadBundle}
          onStartVm={props.onStartVm}
          onStopVm={props.onStopVm}
          onRestartVm={props.onRestartVm}
          onCloseMenu={() => setStartOpen(false)}
        />
      )}

      {/* Windows 11 Quick Settings System Tray Popover */}
      {trayOpen && (
        <div
          className="fixed bottom-14 right-3 z-50 w-72 rounded-2xl border border-[var(--border-strong)]/80 bg-[var(--bg-surface)]/92 backdrop-blur-2xl shadow-2xl p-4 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openWindow('settings')}
              className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3 text-left space-y-1 cursor-pointer"
            >
              <Wifi className="h-4 w-4 text-[var(--accent)]" />
              <p className="text-xs font-medium text-[var(--text-primary)]">
                {props.vmConfig.networkMode === 'bridge' ? 'Bridged LAN' : 'Shared NAT'}
              </p>
            </button>
            <button
              type="button"
              onClick={() =>
                props.onUpdateVmConfig({ notificationsEnabled: !props.vmConfig.notificationsEnabled })
              }
              className={`rounded-xl border p-3 text-left space-y-1 cursor-pointer ${
                props.vmConfig.notificationsEnabled
                  ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
              }`}
            >
              {props.vmConfig.notificationsEnabled ? (
                <Bell className="h-4 w-4 text-[var(--accent)]" />
              ) : (
                <BellOff className="h-4 w-4 text-[var(--text-muted)]" />
              )}
              <p className="text-xs font-medium text-[var(--text-primary)]">
                Alerts {props.vmConfig.notificationsEnabled ? 'On' : 'Muted'}
              </p>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label={muted ? 'Unmute preview slider' : 'Mute preview slider'}
                >
                  {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                Guest Audio
              </span>
              <span className="font-mono-data">{muted ? 0 : volume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
            <span>VM: {props.vmState}</span>
            <button
              type="button"
              onClick={props.onToggleTheme}
              className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline cursor-pointer"
            >
              {props.theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
          </div>
        </div>
      )}

      {/* Centered Floating Windows 11 Taskbar */}
      <footer
        className="fixed bottom-0 inset-x-0 h-12 z-40 border-t border-[var(--border-hairline)]/80 bg-[var(--bg-surface)]/82 backdrop-blur-2xl px-3 flex items-center justify-between gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left subtle host indicator */}
        <div className="hidden lg:flex items-center gap-2 min-w-0 w-40 text-[11px] text-[var(--text-muted)]">
          <span className="truncate font-medium text-[var(--text-secondary)]">
            {props.vmState === 'running' ? 'Win 11 Pro · Preview' : `VM ${props.vmState}`}
          </span>
        </div>

        {/* Center Taskbar Icons */}
        <div className="flex items-center gap-1 mx-auto overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => {
              setTrayOpen(false);
              setStartOpen((v) => !v);
            }}
            className={`h-9 w-9 shrink-0 rounded-md inline-flex items-center justify-center transition-colors cursor-pointer ${
              startOpen ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/80'
            }`}
            aria-label="Start"
            title="Start"
          >
            <WinShellLogo className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={() => {
              setTrayOpen(false);
              setStartOpen(true);
            }}
            className="h-9 px-2.5 shrink-0 rounded-md hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]/80 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>

          {Array.from(new Set([...TASKBAR_WINDOWS, ...windows.map((w) => w.id)])).map((id) => {
            const win = windows.find((w) => w.id === id);
            const isOpen = Boolean(win);
            const isFocused = activeWindowId === id && !win?.minimized;
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleTaskbarApp(id)}
                className={`relative h-9 w-9 shrink-0 rounded-md inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isFocused
                    ? 'bg-[var(--bg-elevated)]'
                    : 'hover:bg-[var(--bg-elevated)]/75'
                }`}
                aria-label={WINDOW_META[id].shortLabel}
                title={WINDOW_META[id].shortLabel}
              >
                {WINDOW_META[id].icon}
                {isOpen && (
                  <span
                    className={`absolute bottom-0.5 h-0.5 rounded-full transition-all ${
                      isFocused ? 'w-4 bg-[var(--accent)]' : 'w-1.5 bg-[var(--text-muted)]'
                    }`}
                  />
                )}
              </button>
            );
          })}

          <div className="h-5 w-px bg-[var(--border-hairline)] mx-1 shrink-0 hidden sm:block" aria-hidden="true" />

          {TASKBAR_QUICK_APPS.map((qa) => (
            <button
              key={qa.appId}
              type="button"
              onClick={() => openAppLauncher(qa.appId)}
              className="relative h-9 w-9 shrink-0 rounded-md hidden sm:inline-flex items-center justify-center hover:bg-[var(--bg-elevated)]/75 transition-colors cursor-pointer"
              aria-label={qa.label}
              title={`Detect & launch ${qa.label}`}
            >
              {qa.icon}
            </button>
          ))}
        </div>

        {/* Right System Tray */}
        <div className="flex items-center gap-1 shrink-0 w-auto lg:w-40 justify-end">
          <button
            type="button"
            onClick={props.onToggleTheme}
            className="h-8 w-8 rounded-md inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/80 hover:text-[var(--text-primary)] cursor-pointer"
            aria-label={props.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={props.theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {props.theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setStartOpen(false);
              setTrayOpen((v) => !v);
            }}
            className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/80 hover:text-[var(--text-primary)] cursor-pointer ${
              trayOpen ? 'bg-[var(--bg-elevated)]' : ''
            }`}
            aria-label="Network and sound quick settings"
            title="Network and sound"
          >
            <Wifi className="h-3.5 w-3.5" />
            {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={showDesktop}
            className="rounded-md px-2 py-1 text-right hover:bg-[var(--bg-elevated)]/80 transition-colors cursor-pointer leading-tight"
            title="Show desktop"
          >
            <div className="text-[11px] font-medium font-mono-data text-[var(--text-primary)]">
              {timeStr}
            </div>
            <div className="text-[10px] font-mono-data text-[var(--text-muted)]">{dateStr}</div>
          </button>
        </div>
      </footer>
    </div>
  );
}
