import type { BundleConfigPayload } from '../shared/types.ts';

export function buildRootInstallScript(cfg: BundleConfigPayload): string {
  const safeVmName = cfg.vmName.replace(/[^a-zA-Z0-9_-]/g, '-');
  return `#!/usr/bin/env bash
set -euo pipefail

# WinShell 11 Pro — Safe Direct-Boot Installer for Ubuntu 26.04.1 LTS (resolute) / 24.04 LTS (noble)
# VM configured name: ${safeVmName} (${cfg.cpuCores} vCPU, ${cfg.ramGb} GB RAM, ${cfg.diskGb} GB qcow2)

INSTALL_DIR="/opt/winshell11"
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
TARGET_USER="\${SUDO_USER:-$USER}"
AUTO_YES=0

if [ "\${1:-}" = "--yes" ] || [ "\${1:-}" = "-y" ]; then
  AUTO_YES=1
fi

if command -v getent >/dev/null 2>&1; then
  TARGET_HOME="$(getent passwd "\${TARGET_USER}" | cut -d: -f6 || true)"
else
  TARGET_HOME="\${HOME}"
fi
TARGET_HOME="\${TARGET_HOME:-$HOME}"

PACKAGES=(
  qemu-system-x86
  qemu-utils
  libvirt-daemon-system
  libvirt-clients
  virtinst
  virt-viewer
  ovmf
  swtpm
  swtpm-tools
  qemu-system-modules-spice
  spice-client-gtk
  freerdp3-x11
  libxcb-cursor0
  python3-libvirt
  python3-venv
  python3-pip
)

echo "Installing WinShell 11 Pro for Ubuntu 26.04 / 24.04 LTS..."
if [ "\${EUID}" -eq 0 ] && [ -z "\${SUDO_USER:-}" ]; then
  echo "WARNING: Run ./install.sh as your normal Ubuntu user, not a root shell."
  exit 1
fi

if command -v lsb_release >/dev/null 2>&1; then
  echo "Detected OS: $(lsb_release -ds)"
fi

if ! grep -qE '(vmx|svm)' /proc/cpuinfo; then
  echo "WARNING: VT-x / AMD-V not detected. Enable hardware virtualization in UEFI/BIOS."
fi

MISSING=()
for pkg in "\${PACKAGES[@]}"; do
  if [ "\${pkg}" = "qemu-system-x86" ] && dpkg-query -W -f='\${Status}' "qemu-system-x86-hwe" 2>/dev/null | grep -q "install ok installed"; then
    continue
  fi
  if ! dpkg-query -W -f='\${Status}' "\${pkg}" 2>/dev/null | grep -q "install ok installed"; then
    MISSING+=("\${pkg}")
  fi
done

echo "Missing APT packages (\${#MISSING[@]}): \${MISSING[*]:-none}"
if [ "\${AUTO_YES}" -ne 1 ]; then
  read -r -p "Proceed with installation? [y/N] " REPLY
  case "\${REPLY}" in
    [yY]|[yY][eE][sS]) ;;
    *)
      echo "Cancelled. No changes made."
      exit 0
      ;;
  esac
fi

if [ "\${#MISSING[@]}" -gt 0 ]; then
  sudo apt update
  sudo apt install -y "\${MISSING[@]}"
fi

sudo systemctl enable --now libvirtd
sudo usermod -aG kvm,libvirt "$TARGET_USER"

if [ ! -f "$SCRIPT_DIR/main.py" ]; then
  echo "Extract winshell11-ubuntu-bundle.zip and run ./install.sh from inside the winshell11 folder."
  exit 1
fi

sudo mkdir -p "$INSTALL_DIR"
sudo cp -r "$SCRIPT_DIR/." "$INSTALL_DIR/"
sudo chown -R "$TARGET_USER:$TARGET_USER" "$INSTALL_DIR"

python3 -m venv --system-site-packages "$INSTALL_DIR/.venv"
"$INSTALL_DIR/.venv/bin/pip" install --upgrade pip
"$INSTALL_DIR/.venv/bin/pip" install -r "$INSTALL_DIR/requirements.txt"

cat <<'EOF' > "$INSTALL_DIR/run-win11.sh"
#!/usr/bin/env bash
cd /opt/winshell11
source /opt/winshell11/.venv/bin/activate
exec python3 /opt/winshell11/main.py --direct-win11 "$@"
EOF
chmod 755 "$INSTALL_DIR/run-win11.sh"

cat <<'EOF' > "$INSTALL_DIR/run-manager.sh"
#!/usr/bin/env bash
cd /opt/winshell11
source /opt/winshell11/.venv/bin/activate
exec python3 /opt/winshell11/main.py --manager "$@"
EOF
chmod 755 "$INSTALL_DIR/run-manager.sh"

cat <<'EOF' > "$INSTALL_DIR/run-app.sh"
#!/usr/bin/env bash
cd /opt/winshell11
source /opt/winshell11/.venv/bin/activate
exec python3 /opt/winshell11/main.py --launch-app "$1"
EOF
chmod 755 "$INSTALL_DIR/run-app.sh"

sudo install -Dm644 "$INSTALL_DIR/assets/icons/winshell11.svg" \\
  /usr/share/icons/hicolor/scalable/apps/winshell11.svg

cat <<'EOF' | sudo tee /usr/share/applications/winshell11.desktop >/dev/null
[Desktop Entry]
Type=Application
Name=Windows 11 Pro (WinShell)
Comment=Open your genuine Windows 11 Pro VM directly on Ubuntu
Exec=/opt/winshell11/run-win11.sh
Icon=winshell11
Terminal=false
Categories=System;Utility;
StartupNotify=true
Actions=Manager;

[Desktop Action Manager]
Name=Open WinShell Control Center
Exec=/opt/winshell11/run-manager.sh
EOF

if [ -d "$TARGET_HOME/Desktop" ]; then
  cp /usr/share/applications/winshell11.desktop "$TARGET_HOME/Desktop/WinShell-11-Pro.desktop"
  chmod 755 "$TARGET_HOME/Desktop/WinShell-11-Pro.desktop"
fi

echo "Done! Log out and back in once, then open 'Windows 11 Pro (WinShell)' to boot straight into Windows 11 Pro."
`;
}

export function buildPackagingAndTestFiles(cfg: BundleConfigPayload): Record<string, string> {
  return {
    'install.sh': buildRootInstallScript(cfg),

    'requirements.txt': `PySide6>=6.7.0
`,

    'README.md': `# WinShell 11 Pro

Genuine Windows 11 Pro integration platform for **Ubuntu 26.04.1 LTS (resolute)** and **Ubuntu 24.04 LTS (noble)** powered by Python 3, PySide6, KVM/QEMU, libvirt, OVMF Secure Boot, virtual TPM 2.0 (swtpm), SPICE WebDAV, virt-viewer, and FreeRDP 3 RemoteApp.

## One-Step Install & Direct Windows 11 Pro Launch

\`\`\`bash
chmod +x install.sh
./install.sh
\`\`\`

Log out and back in once so your user picks up \`kvm\` and \`libvirt\` group membership. After that, launching **Windows 11 Pro (WinShell)** from your Ubuntu Desktop or application menu **starts the VM automatically and opens the Windows 11 Pro window immediately** (passing \`--direct-win11\`).

To open the management dashboard instead, right-click the icon and choose **Open WinShell Control Center** or run:

\`\`\`bash
/opt/winshell11/run-manager.sh
\`\`\`

## Configured Defaults (Baked From Control Center)
- VM Name: \`${cfg.vmName}\`
- vCPU / RAM / Disk: \`${cfg.cpuCores} cores\` / \`${cfg.ramGb} GB\` / \`${cfg.diskGb} GB\`
- Graphics Mode: \`${cfg.graphicsMode}\` (\`${cfg.displayResolution}\`)
- Network Mode: \`${cfg.networkMode}\`
- Clipboard Policy: \`${cfg.clipboardMode}\`
- Secure Boot / TPM 2.0: \`${cfg.secureBootEnabled}\` / \`${cfg.tpm2Enabled}\`

## Run Unit Tests

\`\`\`bash
python3 -m unittest discover -s tests -v
\`\`\`

## Build Standalone .deb Package

\`\`\`bash
./packaging/debian/build_deb.sh
sudo dpkg -i dist/winshell11_1.0.0_amd64.deb
\`\`\`
`,

    'LICENSE': `Apache License
Version 2.0, January 2004
http://www.apache.org/licenses/

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
`,

    'scripts/install_ubuntu24.sh': `#!/usr/bin/env bash
set -euo pipefail

echo "Installing WinShell 11 Pro system dependencies for Ubuntu 26.04 / 24.04 LTS..."
sudo apt update
sudo apt install -y \\
  qemu-system-x86 \\
  qemu-utils \\
  libvirt-daemon-system \\
  libvirt-clients \\
  virtinst \\
  virt-viewer \\
  ovmf \\
  swtpm \\
  swtpm-tools \\
  qemu-system-modules-spice \\
  spice-client-gtk \\
  freerdp3-x11 \\
  libxcb-cursor0 \\
  python3-libvirt \\
  python3-venv \\
  python3-pip

sudo systemctl enable --now libvirtd
sudo usermod -aG kvm,libvirt "$USER"

echo "Creating PEP 668 compliant virtual environment (--system-site-packages)..."
python3 -m venv --system-site-packages .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

echo "Done! Log out and log back in once if you were newly added to kvm/libvirt."
echo "Then start WinShell 11 Pro with: source .venv/bin/activate && python3 main.py"
`,

    'packaging/desktop/winshell11.desktop': `[Desktop Entry]
Type=Application
Name=WinShell 11 Pro
Comment=Manage genuine Windows 11 Pro VM and seamless RemoteApp windows on Ubuntu
Exec=/opt/winshell11/run.sh
Icon=winshell11
Terminal=false
Categories=System;Utility;
StartupNotify=true
`,

    'packaging/debian/DEBIAN/control': `Package: winshell11
Version: 1.0.0
Section: utils
Priority: optional
Architecture: amd64
Maintainer: WinShell Project <noreply@example.invalid>
Depends: python3, python3-libvirt, python3-venv, qemu-system-x86, qemu-utils, libvirt-daemon-system, libvirt-clients, virtinst, virt-viewer, ovmf, swtpm, swtpm-tools, qemu-system-modules-spice, spice-client-gtk, freerdp3-x11, libxcb-cursor0
Description: Genuine Windows 11 Pro KVM/libvirt integration platform for Ubuntu 26.04 and 24.04 LTS.
`,

    'packaging/debian/DEBIAN/postinst': `#!/usr/bin/env bash
set -e
systemctl enable --now libvirtd || true
if [ -n "\${SUDO_USER:-}" ]; then
  usermod -aG kvm,libvirt "$SUDO_USER" || true
fi
exit 0
`,

    'packaging/debian/build_deb.sh': `#!/usr/bin/env bash
set -euo pipefail

PKG_ROOT="build_deb/winshell11_1.0.0_amd64"
rm -rf build_deb dist
mkdir -p "$PKG_ROOT/DEBIAN" "$PKG_ROOT/opt/winshell11" "$PKG_ROOT/usr/share/applications" "$PKG_ROOT/usr/share/icons/hicolor/scalable/apps"

cp packaging/debian/DEBIAN/control "$PKG_ROOT/DEBIAN/control"
cp packaging/debian/DEBIAN/postinst "$PKG_ROOT/DEBIAN/postinst"
chmod 755 "$PKG_ROOT/DEBIAN/postinst"

cp -r main.py requirements.txt README.md LICENSE ui core services database assets "$PKG_ROOT/opt/winshell11/"
cat <<'EOF' > "$PKG_ROOT/opt/winshell11/run.sh"
#!/usr/bin/env bash
cd /opt/winshell11
if [ -d ".venv" ]; then
  source .venv/bin/activate
fi
exec python3 /opt/winshell11/main.py "$@"
EOF
chmod 755 "$PKG_ROOT/opt/winshell11/run.sh"

cp packaging/desktop/winshell11.desktop "$PKG_ROOT/usr/share/applications/winshell11.desktop"
cp assets/icons/winshell11.svg "$PKG_ROOT/usr/share/icons/hicolor/scalable/apps/winshell11.svg"

mkdir -p dist
dpkg-deb --build "$PKG_ROOT" dist/winshell11_1.0.0_amd64.deb
echo "Built package: dist/winshell11_1.0.0_amd64.deb"
`,

    'tests/test_winshell.py': `"""Unit tests verifying validation, XML generation, URL allowlisting, fallback launch, and SQLite CRUD."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from core.app_detector import detect_windows_app, validate_windows_executable
from core.libvirt_manager import VmSpec, generate_domain_xml, validate_vm_name
from database.database import WinShellDatabase
from services.app_launcher import build_app_launch_plan, build_remoteapp_command
from services.download_manager import is_verified_official_url
from services.shared_folders import validate_shared_path


class WinShellTests(unittest.TestCase):
    def test_valid_and_invalid_vm_names(self) -> None:
        self.assertEqual(validate_vm_name("winshell-win11-pro"), "winshell-win11-pro")
        with self.assertRaises(ValueError):
            validate_vm_name("../escape")
        with self.assertRaises(ValueError):
            validate_vm_name("bad name; rm -rf /")

    def test_domain_xml_contains_uefi_secure_boot_tpm2_and_usb(self) -> None:
        xml = generate_domain_xml(
            VmSpec(
                name="win11-test",
                cpu_cores=4,
                ram_gb=8,
                disk_gb=80,
                usb_rules=[{"vendor_id": "045e", "product_id": "0b12", "enabled": True}],
            )
        )
        self.assertIn('secure="yes"', xml)
        self.assertIn('model="tpm-crb"', xml)
        self.assertIn('version="2.0"', xml)
        self.assertIn("org.spice-space.webdav.0", xml)
        self.assertIn('<vendor id="0x045e"/>', xml)

    def test_shared_folder_blocks_system_roots(self) -> None:
        for forbidden in ("/", "/etc", "/boot", "/usr"):
            with self.assertRaises(ValueError):
                validate_shared_path(forbidden)

    def test_remoteapp_builder_and_spice_fallback(self) -> None:
        cmd = build_remoteapp_command(
            host_ip="192.168.122.42",
            username="devuser",
            app_executable=r"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
            client_binary="xfreerdp3",
        )
        self.assertEqual(cmd[0], "xfreerdp3")
        self.assertIn("/v:192.168.122.42", cmd)
        fallback = build_app_launch_plan(
            vm_name="win11-test",
            seamless_supported=False,
            host_ip="192.168.122.42",
            username="devuser",
            app_executable="steam.exe",
            client_binary="xfreerdp3",
        )
        self.assertEqual(fallback["mode"], "spice-desktop")
        self.assertEqual(fallback["command"][0], "virt-viewer")
        with self.assertRaises(ValueError):
            build_remoteapp_command("not-an-ip", "devuser", "wt.exe", client_binary="xfreerdp3")

    def test_official_url_allowlist(self) -> None:
        for good in (
            "https://www.microsoft.com/software-download/windows11",
            "https://apps.microsoft.com/detail/9n0dx20hk701",
            "https://www.google.com/chrome/",
            "https://desktop.telegram.org/",
            "https://www.adobe.com/creativecloud/desktop-app.html",
            "https://store.epicgames.com/en-US/download",
            "https://store.steampowered.com/about/",
        ):
            self.assertTrue(is_verified_official_url(good), f"Expected allowed: {good}")
        self.assertFalse(is_verified_official_url("http://www.microsoft.com/insecure"))
        self.assertFalse(is_verified_official_url("https://untrusted-mirror.example/win11.exe"))

    def test_sqlite_settings_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db = WinShellDatabase(Path(tmp) / "test.db")
            db.set_setting("cpu_cores", "6")
            db.set_setting("startup_mode", "direct-win11")
            self.assertEqual(db.get_setting("cpu_cores"), "6")
            self.assertEqual(db.get_setting("startup_mode"), "direct-win11")
            self.assertGreaterEqual(len(db.list_apps()), 5)
            db.close()

    def test_app_detector_chrome_missing_and_found(self) -> None:
        missing = detect_windows_app(
            vm_name="win11-test",
            app_id="google-chrome",
            probe_fn=lambda _vm, _path: False,
        )
        self.assertFalse(missing.installed)
        self.assertEqual(missing.launch_mode, "unavailable")
        self.assertIn("google.com/chrome", missing.diagnostic)

        found = detect_windows_app(
            vm_name="win11-test",
            app_id="google-chrome",
            probe_fn=lambda _vm, path: path.endswith("chrome.exe"),
        )
        self.assertTrue(found.installed)
        self.assertTrue(found.executable_path.endswith("chrome.exe"))

    def test_app_detector_store_never_redirects_to_http(self) -> None:
        store = detect_windows_app(vm_name="win11-test", app_id="ms-store")
        self.assertEqual(store.launch_mode, "spice-desktop")
        self.assertEqual(store.command[0], "virt-viewer")
        self.assertNotIn("http://", " ".join(store.command))
        self.assertNotIn("https://", " ".join(store.command))
        self.assertIn("Get-AppxPackage", store.diagnostic)

    def test_app_detector_rejects_unsafe_paths(self) -> None:
        with self.assertRaises(ValueError):
            validate_windows_executable(r"C:\\temp\\..\\evil.exe; rm -rf /")


if __name__ == "__main__":
    unittest.main()
`,
  };
}
