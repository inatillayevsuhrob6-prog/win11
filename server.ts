import { execFileSync } from 'child_process';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  buildBundleManifest,
  createBundleZipBuffer,
  generateBundleFiles,
  sanitizeBundleConfig,
} from './server/bundleGenerator.ts';
import { buildRootInstallScript } from './server/bundlePackagingTemplates.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

const APP_CANDIDATE_PATHS: Record<string, string[]> = {
  'google-chrome': [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ],
  'ms-edge': [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ],
  'ms-store': ['ms-windows-store://home', 'Microsoft.WindowsStore (AppxPackage)'],
  'telegram-win': ['C:\\Users\\%USERNAME%\\AppData\\Roaming\\Telegram Desktop\\Telegram.exe'],
  vscode: [
    'C:\\Users\\%USERNAME%\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe',
    'C:\\Program Files\\Microsoft VS Code\\Code.exe',
  ],
  'steam-win': ['C:\\Program Files (x86)\\Steam\\steam.exe'],
  'epic-games': [
    'C:\\Program Files (x86)\\Epic Games\\Launcher\\Portal\\Binaries\\Win32\\EpicGamesLauncher.exe',
  ],
};

function findExecutableOnPath(candidates: string[]): string | null {
  for (const bin of candidates) {
    try {
      const out = execFileSync('which', [bin], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (out) return path.basename(out);
    } catch {
      // Binary not installed on this host
    }
  }
  return null;
}

function sanitizeVmName(raw: unknown): string {
  return typeof raw === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,48}$/.test(raw)
    ? raw
    : 'winshell-win11-pro';
}

function sanitizeAppId(raw: unknown): string {
  return typeof raw === 'string' && /^[a-z0-9][a-z0-9_-]{1,48}$/.test(raw) ? raw : 'custom-app';
}

function inspectHostAndApp(body: Record<string, unknown>) {
  const appId = sanitizeAppId(body?.appId);
  const appName =
    typeof body?.appName === 'string' && body.appName.trim()
      ? body.appName.trim().slice(0, 80)
      : appId;
  const vmName = sanitizeVmName(body?.vmName);
  const seamlessSupported = body?.seamlessSupported !== false && appId !== 'ms-store';
  const requestedExec =
    typeof body?.executablePath === 'string' &&
    body.executablePath.trim() &&
    !body.executablePath.includes('..') &&
    !/[;&|`$\r\n]/.test(body.executablePath)
      ? body.executablePath.trim().slice(0, 240)
      : '';
  const clipboardMode =
    body?.clipboardMode === 'disabled' ? '-clipboard' : '+clipboard';

  const candidatePaths = Array.from(
    new Set([...(APP_CANDIDATE_PATHS[appId] ?? []), ...(requestedExec ? [requestedExec] : [])])
  );

  const kvmAvailable = fs.existsSync('/dev/kvm');
  const virshBin = findExecutableOnPath(['virsh']);
  const rdpClient = findExecutableOnPath(['xfreerdp3', 'wlfreerdp3', 'xfreerdp']);
  const spiceClient = findExecutableOnPath(['virt-viewer', 'remote-viewer']);
  const virshAvailable = Boolean(virshBin);

  let vmFound = false;
  if (virshAvailable && virshBin) {
    try {
      const state = execFileSync(virshBin, ['--connect', 'qemu:///system', 'domstate', vmName], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2500,
      }).trim();
      vmFound = Boolean(state);
    } catch {
      vmFound = false;
    }
  }

  const hostCapable = kvmAvailable && virshAvailable && Boolean(rdpClient || spiceClient);
  const isStore = appId === 'ms-store';
  const primaryExec = candidatePaths[0] ?? requestedExec;

  const recommendedCommand =
    isStore || !seamlessSupported || !rdpClient
      ? `${spiceClient ?? 'virt-viewer'} --connect qemu:///system --attach ${vmName}`
      : `${rdpClient} /v:192.168.122.42 /dynamic-resolution /floatbar:sticky:off,default:visible,show:always ${clipboardMode} /cert:tofu /app:"||program:${primaryExec}"`;

  let diagnosticTitle = '';
  let diagnosticMessage = '';
  let launchMode: 'remoteapp' | 'spice-desktop' | 'unavailable' = 'unavailable';

  if (!hostCapable) {
    const missing: string[] = [];
    if (!kvmAvailable) missing.push('/dev/kvm');
    if (!virshAvailable) missing.push('virsh (libvirt-clients)');
    if (!rdpClient) missing.push('xfreerdp3 (freerdp3-x11)');
    if (!spiceClient) missing.push('virt-viewer');
    diagnosticTitle = isStore
      ? 'Microsoft Store unavailable in browser preview'
      : `${appName} cannot run on this browser host`;
    diagnosticMessage = isStore
      ? `Genuine Microsoft Store (ms-windows-store://home) only runs inside your Windows 11 Pro KVM virtual machine. Missing on this host: ${missing.join(', ')}. Install WinShell 11 Pro on Ubuntu 26.04.1 LTS via install.sh to open the real Store.`
      : `Real executable verification requires your Ubuntu 26.04.1 LTS KVM host. Missing here: ${missing.join(', ')}. Export the .desktop launcher or install WinShell locally with install.sh to verify and launch ${appName}.`;
  } else if (!vmFound) {
    diagnosticTitle = `Windows VM "${vmName}" not defined in libvirt`;
    diagnosticMessage = `KVM tools were found, but libvirt has no domain named "${vmName}". Finish the Setup Wizard with a genuine Windows 11 Pro ISO first.`;
  } else if (isStore) {
    launchMode = 'spice-desktop';
    diagnosticTitle = 'Microsoft Store requires Windows 11 Pro SPICE desktop';
    diagnosticMessage =
      'Microsoft Store is a UWP system package. Launch inside the full Windows 11 Pro desktop via SPICE (and verify with Get-AppxPackage *WindowsStore* in guest PowerShell if missing).';
  } else {
    launchMode = seamlessSupported && rdpClient ? 'remoteapp' : 'spice-desktop';
    diagnosticTitle = 'Guest executable verification pending qemu-guest-agent';
    diagnosticMessage = `Host KVM stack is ready, but ${appName} has not been verified inside the guest yet. Ensure qemu-guest-agent is running in Windows 11 Pro or launch via the Ubuntu WinShell desktop app.`;
  }

  return {
    appId,
    hostCapable,
    kvmAvailable,
    virshAvailable,
    rdpClient,
    spiceClient,
    vmFound,
    guestAgentReachable: false,
    installedVerified: false,
    detectedExecutable: null,
    candidatePaths,
    launchMode,
    diagnosticTitle,
    diagnosticMessage,
    recommendedCommand,
    checkedAt: new Date().toISOString(),
  };
}

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'winshell11-control-center' });
  });

  app.post('/api/apps/detect', (req, res) => {
    try {
      const result = inspectHostAndApp(req.body ?? {});
      res.json(result);
    } catch {
      res.status(400).json({ error: 'Invalid application detection request.' });
    }
  });

  app.post('/api/apps/launch', (req, res) => {
    try {
      const result = inspectHostAndApp(req.body ?? {});
      if (!result.hostCapable) {
        res.status(422).json({
          ok: false,
          shortError: 'Ubuntu KVM host required',
          error: result.diagnosticMessage,
          recommendedCommand: result.recommendedCommand,
        });
        return;
      }
      if (!result.vmFound) {
        res.status(422).json({
          ok: false,
          shortError: 'Windows VM not found',
          error: result.diagnosticMessage,
          recommendedCommand: result.recommendedCommand,
        });
        return;
      }
      res.status(422).json({
        ok: false,
        shortError: 'Use native WinShell launcher on Ubuntu',
        error:
          'Direct desktop window spawning must be executed by the native PySide6 WinShell 11 Pro app (/opt/winshell11/run-win11.sh) so Wayland/X11 sessions and qemu-guest-agent checks run securely under your user account.',
        recommendedCommand: result.recommendedCommand,
      });
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid launch request.' });
    }
  });

  app.get('/api/bundle/install.sh', (_req, res) => {
    const script = buildRootInstallScript(sanitizeBundleConfig(undefined));
    res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="install.sh"');
    res.send(script);
  });

  app.post('/api/bundle/install.sh', (req, res) => {
    try {
      const script = buildRootInstallScript(sanitizeBundleConfig(req.body));
      res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="install.sh"');
      res.send(script);
    } catch {
      res.status(400).json({ error: 'Invalid bundle configuration payload.' });
    }
  });

  app.post('/api/bundle/manifest', (req, res) => {
    try {
      const files = generateBundleFiles(req.body);
      res.json(buildBundleManifest(files));
    } catch {
      res.status(400).json({ error: 'Invalid bundle configuration payload.' });
    }
  });

  app.post('/api/bundle/file', (req, res) => {
    try {
      const requestedPath = req.body?.filePath;
      if (typeof requestedPath !== 'string' || !requestedPath || requestedPath.includes('..')) {
        res.status(400).json({ error: 'Valid filePath is required.' });
        return;
      }
      const files = generateBundleFiles(req.body?.config);
      const content = files[requestedPath];
      if (typeof content !== 'string') {
        res.status(404).json({ error: 'Requested module file not found.' });
        return;
      }
      res.json({ path: requestedPath, content });
    } catch {
      res.status(400).json({ error: 'Failed to read generated source file.' });
    }
  });

  app.post('/api/bundle/download', async (req, res) => {
    try {
      const files = generateBundleFiles(req.body);
      const buffer = await createBundleZipBuffer(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="winshell11-ubuntu-bundle.zip"');
      res.setHeader('Content-Length', String(buffer.byteLength));
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Could not generate downloadable ZIP archive.' });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WinShell 11 Pro server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start WinShell 11 Pro server:', err);
  process.exit(1);
});
