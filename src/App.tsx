import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_VM_CONFIG,
  INITIAL_APP_CATALOG,
  INITIAL_SHARED_FOLDERS,
  INITIAL_SNAPSHOTS,
  OFFICIAL_HOST_PROFILES,
} from '../shared/catalog.ts';
import type {
  AppCatalogEntry,
  ClipboardMode,
  DisplayMode,
  SharedFolderEntry,
  SnapshotEntry,
  TelemetryPoint,
  ThemeMode,
  VmConfig,
  VmRuntimeState,
} from '../shared/types.ts';
import { ToastBar, type ToastItem } from './components/ToastBar.tsx';
import { Win11Desktop } from './components/Win11Desktop.tsx';
import {
  buildBundlePayload,
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './utils/storage.ts';

function createInitialTelemetry(): TelemetryPoint[] {
  return Array.from({ length: 18 }, (_, i) => ({
    time: `${String(i).padStart(2, '0')}s`,
    cpu: 18 + (i % 5) * 3,
    ram: 48 + (i % 4) * 2,
    diskIo: 14 + (i % 6) * 5,
    netMbps: 8 + (i % 5) * 2.5,
  }));
}

export default function App() {
  const saved = useMemo(() => loadPersistedState(), []);

  const [theme, setTheme] = useState<ThemeMode>(saved.theme === 'light' ? 'light' : 'dark');
  const [hostProfileId, setHostProfileId] = useState<string>(
    saved.hostProfileId || OFFICIAL_HOST_PROFILES[0].id
  );
  const [wizardStep, setWizardStep] = useState<number>(saved.wizardStep ?? 1);
  const [wizardCompleted, setWizardCompleted] = useState<boolean>(saved.wizardCompleted ?? true);

  const [vmConfig, setVmConfig] = useState<VmConfig>({
    ...DEFAULT_VM_CONFIG,
    ...(saved.vmConfig ?? {}),
  });
  // Start directly inside the running Windows 11 Pro desktop experience
  const [vmState, setVmState] = useState<VmRuntimeState>('running');
  const [sharedFolders, setSharedFolders] = useState<SharedFolderEntry[]>(
    saved.sharedFolders ?? INITIAL_SHARED_FOLDERS
  );
  const [snapshots, setSnapshots] = useState<SnapshotEntry[]>(
    saved.snapshots ?? INITIAL_SNAPSHOTS
  );
  const [apps, setApps] = useState<AppCatalogEntry[]>(() => {
    if (!saved.apps || !Array.isArray(saved.apps)) return INITIAL_APP_CATALOG;
    const savedById = new Map(saved.apps.map((a) => [a.id, a]));
    const merged = INITIAL_APP_CATALOG.map((base) =>
      savedById.has(base.id) ? { ...base, ...savedById.get(base.id)! } : base
    );
    const extras = saved.apps.filter((a) => !INITIAL_APP_CATALOG.some((b) => b.id === a.id));
    return [...merged, ...extras];
  });
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>(createInitialTelemetry);

  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloadingInstall, setIsDownloadingInstall] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);
  const lifecycleTimerRef = useRef<number | null>(null);

  const hostProfile =
    OFFICIAL_HOST_PROFILES.find((p) => p.id === hostProfileId) ?? OFFICIAL_HOST_PROFILES[0];

  const bundlePayload = useMemo(
    () => buildBundlePayload(vmConfig, sharedFolders, apps),
    [vmConfig, sharedFolders, apps]
  );

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Persist user configuration locally
  useEffect(() => {
    savePersistedState({
      theme,
      hostProfileId,
      wizardStep,
      wizardCompleted,
      vmConfig,
      sharedFolders,
      snapshots,
      apps,
    });
  }, [theme, hostProfileId, wizardStep, wizardCompleted, vmConfig, sharedFolders, snapshots, apps]);

  useEffect(() => {
    return () => {
      if (lifecycleTimerRef.current !== null) {
        window.clearTimeout(lifecycleTimerRef.current);
      }
    };
  }, []);

  // Rolling simulated telemetry while preview VM is running
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTelemetry((prev) => {
        const now = new Date();
        const time = now.toLocaleTimeString([], {
          hour12: false,
          minute: '2-digit',
          second: '2-digit',
        });
        if (vmState === 'running') {
          const last = prev[prev.length - 1];
          const jitter = (base: number, delta: number, min: number, max: number) =>
            Math.max(min, Math.min(max, base + (Math.random() - 0.48) * delta));
          return [
            ...prev.slice(1),
            {
              time,
              cpu: jitter(last.cpu || 22, 14, 8, 76),
              ram: jitter(last.ram || 52, 4, 42, 72),
              diskIo: jitter(last.diskIo || 28, 36, 4, 160),
              netMbps: jitter(last.netMbps || 12, 14, 1.2, 78),
            },
          ];
        }
        return [...prev.slice(1), { time, cpu: 0, ram: 0, diskIo: 0, netMbps: 0 }];
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [vmState]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearTimer = () => {
    if (lifecycleTimerRef.current !== null) {
      window.clearTimeout(lifecycleTimerRef.current);
      lifecycleTimerRef.current = null;
    }
  };

  const handleStartVm = () => {
    clearTimer();
    setVmState('starting');
    notify('Starting Windows 11 Pro preview VM...', 'info');
    lifecycleTimerRef.current = window.setTimeout(() => {
      setVmState('running');
      notify('Windows 11 Pro preview VM is running.', 'ok');
    }, 1100);
  };

  const handleStopVm = () => {
    clearTimer();
    setVmState('stopping');
    notify('Sending graceful ACPI shutdown...', 'info');
    lifecycleTimerRef.current = window.setTimeout(() => {
      setVmState('stopped');
      notify('Windows 11 Pro preview VM stopped cleanly.', 'ok');
    }, 900);
  };

  const handleRestartVm = () => {
    clearTimer();
    setVmState('restarting');
    notify('Restarting Windows 11 Pro preview VM...', 'info');
    lifecycleTimerRef.current = window.setTimeout(() => {
      setVmState('running');
      notify('Restart complete.', 'ok');
    }, 1400);
  };

  const handleUpdateVmConfig = (patch: Partial<VmConfig>) => {
    setVmConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleDisplayModeChange = (displayMode: DisplayMode) => {
    handleUpdateVmConfig({ displayMode });
    notify(`Presentation mode set to ${displayMode}.`, 'ok');
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleDownloadInstallSh = async () => {
    setIsDownloadingInstall(true);
    try {
      const res = await fetch('/api/bundle/install.sh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bundlePayload),
      });
      if (!res.ok) throw new Error('Install script download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'install.sh';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Downloaded install.sh for Ubuntu 26.04.1 LTS', 'ok');
    } catch {
      notify('Could not download install.sh.', 'error');
    } finally {
      setIsDownloadingInstall(false);
    }
  };

  const handleDownloadBundle = async () => {
    setIsDownloading(true);
    try {
      const res = await fetch('/api/bundle/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bundlePayload),
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'winshell11-ubuntu-bundle.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Downloaded winshell11-ubuntu-bundle.zip', 'ok');
    } catch {
      notify('Could not download the Ubuntu source bundle.', 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleResetWorkspace = () => {
    clearPersistedState();
    setTheme('dark');
    setHostProfileId(OFFICIAL_HOST_PROFILES[0].id);
    setVmConfig(DEFAULT_VM_CONFIG);
    setSharedFolders(INITIAL_SHARED_FOLDERS);
    setSnapshots(INITIAL_SNAPSHOTS);
    setApps(INITIAL_APP_CATALOG);
    setWizardStep(1);
    setWizardCompleted(true);
    notify('Workspace reset to default Ubuntu 26.04.1 LTS profile.', 'ok');
  };

  return (
    <>
      <Win11Desktop
        theme={theme}
        vmConfig={vmConfig}
        vmState={vmState}
        hostProfile={hostProfile}
        wizardStep={wizardStep}
        wizardCompleted={wizardCompleted}
        telemetry={telemetry}
        sharedFolders={sharedFolders}
        snapshots={snapshots}
        apps={apps}
        bundlePayload={bundlePayload}
        isDownloading={isDownloading}
        isDownloadingInstall={isDownloadingInstall}
        onToggleTheme={handleToggleTheme}
        onStartVm={handleStartVm}
        onStopVm={handleStopVm}
        onRestartVm={handleRestartVm}
        onDisplayModeChange={handleDisplayModeChange}
        onStepChange={setWizardStep}
        onSelectHostProfile={(id) => {
          setHostProfileId(id);
          notify('Updated host compatibility profile.', 'info');
        }}
        onUpdateVmConfig={handleUpdateVmConfig}
        onCompleteWizard={() => {
          setWizardCompleted(true);
          handleUpdateVmConfig({ installState: 'ready' });
          notify('Setup wizard completed. VM marked ready.', 'ok');
        }}
        onToggleInstalled={(id) =>
          setApps((prev) =>
            prev.map((a) => (a.id === id ? { ...a, installed: !a.installed } : a))
          )
        }
        onToggleShortcut={(id) =>
          setApps((prev) =>
            prev.map((a) => (a.id === id ? { ...a, shortcutEnabled: !a.shortcutEnabled } : a))
          )
        }
        onUpdateAppArgs={(id, executablePath, defaultArgs) =>
          setApps((prev) =>
            prev.map((a) => (a.id === id ? { ...a, executablePath, defaultArgs } : a))
          )
        }
        onAddFolder={(entry) =>
          setSharedFolders((prev) => [...prev, { ...entry, id: `sf-${Date.now()}` }])
        }
        onToggleFolder={(id) =>
          setSharedFolders((prev) =>
            prev.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f))
          )
        }
        onDeleteFolder={(id) => {
          setSharedFolders((prev) => prev.filter((f) => f.id !== id));
          notify('Removed shared folder mapping.', 'info');
        }}
        onChangeClipboardMode={(mode: ClipboardMode) => {
          handleUpdateVmConfig({ clipboardMode: mode });
          notify(`Clipboard sharing set to ${mode}.`, 'ok');
        }}
        onToggleUsbRule={(id) =>
          setVmConfig((prev) => ({
            ...prev,
            usbRules: prev.usbRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
          }))
        }
        onCreateSnapshot={(label, description) => {
          const now = new Date();
          const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
          const parentLabel = snapshots[snapshots.length - 1]?.label ?? 'None';
          setSnapshots((prev) => [
            ...prev,
            {
              id: `snap-${Date.now()}`,
              label,
              description,
              createdAt,
              sizeGb: Number((18 + Math.random() * 14).toFixed(1)),
              vmState: vmState === 'running' ? 'running' : 'shutoff',
              parentLabel,
            },
          ]);
          notify(`Created snapshot "${label}".`, 'ok');
        }}
        onRestoreSnapshot={(id) => {
          const target = snapshots.find((s) => s.id === id);
          if (target) {
            notify(`Preview restored to snapshot "${target.label}".`, 'ok');
          }
        }}
        onDeleteSnapshot={(id) => {
          setSnapshots((prev) => prev.filter((s) => s.id !== id));
          notify('Snapshot removed.', 'info');
        }}
        onResetWorkspace={handleResetWorkspace}
        onDownloadBundle={handleDownloadBundle}
        onDownloadInstallSh={handleDownloadInstallSh}
        onNotify={notify}
      />

      <ToastBar toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
