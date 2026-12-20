import type { BundleConfigPayload } from '../shared/types.ts';

export function buildServiceAndDbFiles(cfg: BundleConfigPayload): Record<string, string> {
  const safeSharedJson = JSON.stringify(
    cfg.sharedFolders.map((f) => ({
      host_path: f.hostPath,
      guest_label: f.guestLabel,
      read_only: f.accessMode === 'read-only',
      enabled: f.enabled,
    })),
    null,
    2
  );

  const safeAppsJson = JSON.stringify(
    cfg.apps.map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      executable_path: a.executablePath,
      default_args: a.defaultArgs,
      official_url: a.officialUrl,
      shortcut_enabled: a.shortcutEnabled,
    })),
    null,
    2
  );

  return {
    'services/__init__.py': `"""Background desktop integration services for WinShell 11 Pro."""
`,

    'services/clipboard.py': `"""Clipboard sharing policy definitions for SPICE and FreeRDP 3."""
from __future__ import annotations

VALID_CLIPBOARD_MODES = {"bidirectional", "host-to-guest", "guest-to-host", "disabled"}


def validate_clipboard_mode(mode: str) -> str:
    if mode not in VALID_CLIPBOARD_MODES:
        raise ValueError(f"Unsupported clipboard mode '{mode}'. Choose from {sorted(VALID_CLIPBOARD_MODES)}.")
    return mode


def freerdp_clipboard_flag(mode: str) -> str:
    validated = validate_clipboard_mode(mode)
    if validated == "disabled":
        return "-clipboard"
    if validated == "host-to-guest":
        return "+clipboard"
    return "+clipboard"
`,

    'services/shared_folders.py': `"""Validated host-to-guest shared folder configuration for SPICE WebDAV."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import List


FORBIDDEN_ROOTS = {
    Path("/"),
    Path("/boot"),
    Path("/etc"),
    Path("/proc"),
    Path("/sys"),
    Path("/dev"),
    Path("/usr"),
    Path("/var"),
}


@dataclass
class SharedFolder:
    host_path: str
    guest_label: str
    read_only: bool = False
    enabled: bool = True


def validate_shared_path(host_path: str) -> Path:
    resolved = Path(host_path).expanduser().resolve(strict=False)
    if resolved in FORBIDDEN_ROOTS:
        raise ValueError(f"Sharing critical system directory '{resolved}' is blocked for safety.")
    if ".." in Path(host_path).parts:
        raise ValueError("Parent traversal ('..') is not allowed in shared folder paths.")
    return resolved


def ensure_shared_folder(folder: SharedFolder) -> Path:
    safe_path = validate_shared_path(folder.host_path)
    safe_path.mkdir(parents=True, exist_ok=True)
    return safe_path


def spice_webdav_summary(folders: List[SharedFolder]) -> List[str]:
    return [
        f"{f.guest_label} -> {f.host_path} ({'ro' if f.read_only else 'rw'})"
        for f in folders
        if f.enabled
    ]
`,

    'services/app_launcher.py': `"""FreeRDP 3 RemoteApp command builder and Ubuntu .desktop shortcut writer."""
from __future__ import annotations

import ipaddress
import re
from pathlib import Path
from typing import Dict, List, Optional

from core.integration_manager import build_spice_command, detect_rdp_client
from services.clipboard import freerdp_clipboard_flag


APP_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{1,48}$")


def validate_host_ip(host_ip: str) -> str:
    ipaddress.ip_address(host_ip)
    return host_ip


def build_remoteapp_command(
    host_ip: str,
    username: str,
    app_executable: str,
    app_args: str = "",
    clipboard_mode: str = "${cfg.clipboardMode}",
    client_binary: Optional[str] = None,
) -> List[str]:
    """Build safe argument list for FreeRDP 3 RemoteApp without storing passwords."""
    safe_ip = validate_host_ip(host_ip)
    if not username or any(ch in username for ch in ("\\n", "\\r", ";", "&", "|")):
        raise ValueError("Invalid Windows username.")
    binary = client_binary or detect_rdp_client()
    app_spec = f"||program:{app_executable}"
    if app_args.strip():
        app_spec = f"{app_spec},cmd:{app_args.strip()}"
    return [
        binary,
        f"/v:{safe_ip}",
        f"/u:{username}",
        "/dynamic-resolution",
        "/floatbar:sticky:off,default:visible,show:always",
        freerdp_clipboard_flag(clipboard_mode),
        "/cert:tofu",
        f"/app:{app_spec}",
    ]


def build_app_launch_plan(
    vm_name: str,
    seamless_supported: bool,
    host_ip: str,
    username: str,
    app_executable: str,
    app_args: str = "",
    clipboard_mode: str = "${cfg.clipboardMode}",
    client_binary: Optional[str] = None,
) -> Dict[str, object]:
    """Use FreeRDP 3 RemoteApp when supported, or fall back to full SPICE Windows desktop."""
    if seamless_supported:
        return {
            "mode": "remoteapp",
            "command": build_remoteapp_command(
                host_ip=host_ip,
                username=username,
                app_executable=app_executable,
                app_args=app_args,
                clipboard_mode=clipboard_mode,
                client_binary=client_binary,
            ),
        }
    return {
        "mode": "spice-desktop",
        "command": build_spice_command("qemu:///system", vm_name, fullscreen=False),
        "reason": "Application works more reliably inside the full Windows 11 Pro desktop.",
    }


def write_desktop_shortcut(
    app_id: str,
    app_name: str,
    exec_command: List[str],
    icon_name: str = "winshell11",
    output_dir: Path | None = None,
) -> Path:
    if not APP_ID_PATTERN.match(app_id):
        raise ValueError("Invalid app_id for desktop shortcut.")
    target_dir = output_dir or (Path.home() / ".local" / "share" / "applications")
    target_dir.mkdir(parents=True, exist_ok=True)
    desktop_file = target_dir / f"winshell11-{app_id}.desktop"
    escaped_exec = " ".join(f'"{arg}"' if " " in arg else arg for arg in exec_command)
    content = f"""[Desktop Entry]
Type=Application
Name={app_name} (Windows 11)
Comment=Launch {app_name} via WinShell 11 Pro
Exec={escaped_exec}
Icon={icon_name}
Terminal=false
Categories=Utility;
StartupNotify=true
"""
    desktop_file.write_text(content, encoding="utf-8")
    return desktop_file
`,

    'services/download_manager.py': `"""Domain-allowlisted official software link verifier."""
from __future__ import annotations

from urllib.parse import urlparse


VERIFIED_DOMAINS = {
    "microsoft.com",
    "apps.microsoft.com",
    "learn.microsoft.com",
    "code.visualstudio.com",
    "visualstudio.microsoft.com",
    "google.com",
    "mozilla.org",
    "libreoffice.org",
    "adobe.com",
    "getpaint.net",
    "blender.org",
    "videolan.org",
    "obsproject.com",
    "telegram.org",
    "desktop.telegram.org",
    "zoom.us",
    "7-zip.org",
    "store.steampowered.com",
    "epicgames.com",
    "store.epicgames.com",
    "github.com",
    "spice-space.org",
}


def is_verified_official_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme != "https":
        return False
    host = (parsed.hostname or "").lower()
    return any(host == d or host.endswith(f".{d}") for d in VERIFIED_DOMAINS)
`,

    'database/__init__.py': `"""SQLite persistence layer for WinShell 11 Pro settings and metadata."""
`,

    'database/database.py': `"""SQLite storage for WinShell 11 Pro VM settings, shared folders, and app entries."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any, Dict, List


DEFAULT_DB_PATH = Path.home() / ".local" / "share" / "winshell11" / "winshell11.db"

SEED_SHARED_FOLDERS = json.loads(r"""${safeSharedJson}""")
SEED_APPS = json.loads(r"""${safeAppsJson}""")


class WinShellDatabase:
    def __init__(self, db_path: Path | str = DEFAULT_DB_PATH) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(self.db_path))
        self.conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        self.conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS shared_folders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                host_path TEXT UNIQUE NOT NULL,
                guest_label TEXT NOT NULL,
                read_only INTEGER NOT NULL DEFAULT 0,
                enabled INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS apps (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                executable_path TEXT NOT NULL,
                default_args TEXT NOT NULL DEFAULT '',
                official_url TEXT NOT NULL,
                shortcut_enabled INTEGER NOT NULL DEFAULT 0
            );
            """
        )
        self.conn.commit()
        self._seed_defaults()

    def _seed_defaults(self) -> None:
        defaults = {
            "theme": "dark",
            "vm_name": "${cfg.vmName.replace(/[^a-zA-Z0-9_-]/g, '-')}",
            "cpu_cores": "${cfg.cpuCores}",
            "ram_gb": "${cfg.ramGb}",
            "disk_gb": "${cfg.diskGb}",
            "graphics_mode": "${cfg.graphicsMode}",
            "network_mode": "${cfg.networkMode}",
            "clipboard_mode": "${cfg.clipboardMode}",
            "display_mode": "${cfg.displayMode}",
            "startup_mode": "${cfg.startupMode}",
            "notifications_enabled": "${cfg.notificationsEnabled ? '1' : '0'}",
            "integration_mode": "${cfg.integrationMode}",
            "auto_export_shortcuts": "${cfg.autoExportShortcuts ? '1' : '0'}",
        }
        for key, value in defaults.items():
            self.conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (key, value),
            )
        for folder in SEED_SHARED_FOLDERS:
            self.conn.execute(
                "INSERT OR IGNORE INTO shared_folders (host_path, guest_label, read_only, enabled) VALUES (?, ?, ?, ?)",
                (
                    folder["host_path"],
                    folder["guest_label"],
                    1 if folder["read_only"] else 0,
                    1 if folder["enabled"] else 0,
                ),
            )
        for app in SEED_APPS:
            self.conn.execute(
                "INSERT OR IGNORE INTO apps (id, name, category, executable_path, default_args, official_url, shortcut_enabled) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    app["id"],
                    app["name"],
                    app["category"],
                    app["executable_path"],
                    app["default_args"],
                    app["official_url"],
                    1 if app["shortcut_enabled"] else 0,
                ),
            )
        self.conn.commit()

    def get_setting(self, key: str, fallback: str = "") -> str:
        row = self.conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
        return row["value"] if row else fallback

    def set_setting(self, key: str, value: str) -> None:
        self.conn.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )
        self.conn.commit()

    def list_shared_folders(self) -> List[Dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM shared_folders ORDER BY id").fetchall()
        return [dict(r) for r in rows]

    def list_apps(self) -> List[Dict[str, Any]]:
        rows = self.conn.execute("SELECT * FROM apps ORDER BY category, name").fetchall()
        return [dict(r) for r in rows]

    def close(self) -> None:
        self.conn.close()
`,

    'main.py': `"""Entry point for WinShell 11 Pro native Ubuntu 26.04 / 24.04 desktop application.

Default launch mode (--direct-win11):
  Starts the genuine Windows 11 Pro KVM VM if it is defined and opens its
  SPICE desktop window immediately. If the VM has not been provisioned yet
  (or if --manager is passed), opens the PySide6 Setup & Control Center.
"""
from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

from PySide6.QtWidgets import QApplication, QMessageBox

from core.integration_manager import launch_spice_desktop
from core.libvirt_manager import LibvirtManager
from database.database import WinShellDatabase
from ui.main_window import MainWindow


def load_theme(app: QApplication, mode: str) -> None:
    theme_file = Path(__file__).parent / "assets" / "themes" / f"{mode}_mica.qss"
    if theme_file.exists():
        app.setStyleSheet(theme_file.read_text(encoding="utf-8"))


def try_direct_win11_launch(vm_name: str, fullscreen: bool = True) -> tuple[bool, str]:
    """Start the VM if stopped, wait until running, and open the Windows 11 Pro SPICE window directly."""
    try:
        mgr = LibvirtManager()
        state = mgr.get_state(vm_name)
        if state != "running":
            mgr.start(vm_name)
            for _ in range(30):
                time.sleep(0.5)
                if mgr.get_state(vm_name) == "running":
                    break
        proc = launch_spice_desktop("qemu:///system", vm_name, fullscreen=fullscreen)
        proc.wait()
        return True, ""
    except Exception as exc:
        return False, str(exc)


def try_direct_app_launch(vm_name: str, app_id: str, db: WinShellDatabase) -> int:
    """Launch a genuine Windows app directly via FreeRDP 3 RemoteApp or SPICE desktop without modal popups."""
    import subprocess
    from core.app_detector import detect_windows_app

    match = next((a for a in db.list_apps() if a["id"] == app_id), None)
    configured_path = match["executable_path"] if match else ""
    result = detect_windows_app(
        vm_name=vm_name,
        app_id=app_id,
        configured_path=configured_path,
    )
    if result.command:
        proc = subprocess.Popen(result.command, shell=False)
        proc.wait()
        return 0
    sys.stderr.write(f"{result.diagnostic}\\n")
    return 1


def main() -> int:
    parser = argparse.ArgumentParser(description="WinShell 11 Pro Launcher")
    parser.add_argument("--direct-win11", action="store_true", help="Open Windows 11 Pro window directly (default)")
    parser.add_argument("--launch-app", type=str, default="", help="Launch a specific Windows app directly")
    parser.add_argument("--manager", action="store_true", help="Open WinShell management control center")
    parser.add_argument("--windowed", action="store_true", help="Open Windows 11 Pro in normal window mode")
    args = parser.parse_args()

    db = WinShellDatabase()
    vm_name = db.get_setting("vm_name", "winshell-win11-pro")
    startup_mode = db.get_setting("startup_mode", "${cfg.startupMode}")

    if args.launch_app:
        exit_code = try_direct_app_launch(vm_name=vm_name, app_id=args.launch_app.strip(), db=db)
        db.close()
        return exit_code

    # Default: jump straight into the genuine Windows 11 Pro window with zero popups
    should_open_direct = (not args.manager) and (args.direct_win11 or startup_mode != "manager")
    if should_open_direct:
        fullscreen = (not args.windowed) and (startup_mode != "windowed-win11")
        launched, _launch_error = try_direct_win11_launch(vm_name=vm_name, fullscreen=fullscreen)
        if launched:
            db.close()
            return 0

    app = QApplication(sys.argv)
    app.setApplicationName("WinShell 11 Pro")
    app.setOrganizationName("WinShell")

    if os.geteuid() == 0:
        QMessageBox.warning(
            None,
            "Root Execution Detected",
            "WinShell 11 Pro should run as your regular Ubuntu user account "
            "after joining the kvm and libvirt groups.",
        )

    theme_mode = db.get_setting("theme", "dark")
    load_theme(app, theme_mode)

    window = MainWindow(db=db, theme_loader=lambda m: load_theme(app, m))
    # If VM wasn't ready for direct launch, open straight on the Setup Wizard tab (no popup dialog)
    if should_open_direct:
        window.switch_page(1)
    window.show()
    exit_code = app.exec()
    db.close()
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
`,
  };
}
