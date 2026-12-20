import { Download, Copy, FileCode2, FolderOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BundleConfigPayload, BundleManifest } from '../../shared/types.ts';
import { copyToClipboard } from '../utils/storage.ts';

interface BundleExporterViewProps {
  bundlePayload: BundleConfigPayload;
  isDownloading: boolean;
  onDownloadBundle: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'info' | 'error') => void;
}

const QUICK_START_COMMANDS = `unzip winshell11-ubuntu-bundle.zip && cd winshell11
chmod +x scripts/install_ubuntu24.sh packaging/debian/build_deb.sh
./scripts/install_ubuntu24.sh
python3 -m unittest discover -s tests -v
./packaging/debian/build_deb.sh`;

export function BundleExporterView({
  bundlePayload,
  isDownloading,
  onDownloadBundle,
  onNotify,
}: BundleExporterViewProps) {
  const [manifest, setManifest] = useState<BundleManifest | null>(null);
  const [selectedPath, setSelectedPath] = useState<string>('main.py');
  const [fileContent, setFileContent] = useState<string>('');
  const [loadingManifest, setLoadingManifest] = useState<boolean>(true);
  const [loadingFile, setLoadingFile] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingManifest(true);
    setError(null);
    fetch('/api/bundle/manifest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bundlePayload),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load bundle manifest.');
        return res.json() as Promise<BundleManifest>;
      })
      .then((data) => {
        if (!active) return;
        setManifest(data);
        if (!data.files.some((f) => f.path === selectedPath) && data.files.length > 0) {
          setSelectedPath(data.files[0].path);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to reach bundle generator API.');
      })
      .finally(() => {
        if (active) setLoadingManifest(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(bundlePayload)]);

  useEffect(() => {
    if (!selectedPath) return;
    let active = true;
    setLoadingFile(true);
    fetch('/api/bundle/file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: selectedPath, config: bundlePayload }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load source file.');
        return res.json() as Promise<{ path: string; content: string }>;
      })
      .then((data) => {
        if (active) setFileContent(data.content);
      })
      .catch(() => {
        if (active) setFileContent('Unable to fetch file content.');
      })
      .finally(() => {
        if (active) setLoadingFile(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPath, JSON.stringify(bundlePayload)]);

  const activeMeta = manifest?.files.find((f) => f.path === selectedPath);

  const handleCopy = async (label: string, text: string) => {
    const ok = await copyToClipboard(text);
    onNotify(ok ? `Copied ${label}` : 'Clipboard unavailable.', ok ? 'ok' : 'error');
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1280px] mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Ubuntu Source Bundle
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Tailored for Ubuntu 26.04.1 LTS (resolute) and 24.04 LTS · {manifest ? `${manifest.totalFiles} files · ${manifest.totalLines.toLocaleString()} lines` : 'Loading manifest...'}
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadBundle}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-4 py-2 text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {isDownloading ? 'Packaging ZIP...' : 'Download winshell11-ubuntu-bundle.zip'}
        </button>
      </div>

      {/* Exact Terminal Quick Start */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Ubuntu 26.04.1 LTS (resolute) Quick Install, Test & .deb Build
          </h2>
          <button
            type="button"
            onClick={() => handleCopy('Ubuntu commands', QUICK_START_COMMANDS)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" /> Copy commands
          </button>
        </div>
        <pre className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs font-mono-data text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
          {QUICK_START_COMMANDS}
        </pre>
      </section>

      {error && (
        <div className="rounded-xl border border-[var(--status-err)]/40 bg-[var(--bg-surface)] p-4 text-sm text-[var(--status-err)]">
          {error}
        </div>
      )}

      {/* Split Explorer */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)] max-h-[540px] overflow-y-auto p-3 space-y-1">
          <div className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-[var(--text-muted)]">
            <FolderOpen className="h-3.5 w-3.5" />
            <span>winshell11/</span>
          </div>
          {loadingManifest && !manifest ? (
            <div className="p-3 text-xs text-[var(--text-muted)]">Generating bundle manifest...</div>
          ) : (
            manifest?.files.map((file) => {
              const active = file.path === selectedPath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span className="font-mono-data truncate">{file.path}</span>
                  </span>
                  <span className="font-mono-data text-[11px] opacity-65 shrink-0">
                    {file.lines}L
                  </span>
                </button>
              );
            })
          )}
        </aside>

        <div className="lg:col-span-8 flex flex-col min-w-0">
          <div className="px-5 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-canvas)]/60">
            <div className="min-w-0">
              <p className="font-mono-data text-xs font-semibold text-[var(--text-primary)] truncate">
                winshell11/{selectedPath}
              </p>
              {activeMeta && (
                <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                  {activeMeta.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopy(selectedPath, fileContent)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
            >
              <Copy className="h-3.5 w-3.5" /> Copy file
            </button>
          </div>
          <div className="flex-1 overflow-auto p-5 bg-[var(--bg-canvas)] max-h-[480px]">
            {loadingFile ? (
              <p className="text-xs text-[var(--text-muted)]">Loading source preview...</p>
            ) : (
              <pre className="text-xs font-mono-data text-[var(--text-secondary)] leading-relaxed whitespace-pre">
                {fileContent}
              </pre>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
