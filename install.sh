#!/usr/bin/env bash
set -euo pipefail

# WinShell 11 Pro — Safe Direct-Boot Installer for Ubuntu 26.04.1 LTS (resolute) / 24.04 LTS (noble)
# Installs official Ubuntu APT packages for KVM/QEMU, libvirt, OVMF Secure Boot, swtpm TPM 2.0,
# SPICE, virt-viewer, FreeRDP 3, and python3-libvirt, then installs PySide6 in a PEP 668 virtualenv.
# Asks for explicit user confirmation before installing packages or modifying desktop launchers.

INSTALL_DIR="/opt/winshell11"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_USER="${SUDO_USER:-$USER}"
AUTO_YES=0

if [ "${1:-}" = "--yes" ] || [ "${1:-}" = "-y" ]; then
  AUTO_YES=1
fi

# Safely resolve target home directory without eval
if command -v getent >/dev/null 2>&1; then
  TARGET_HOME="$(getent passwd "${TARGET_USER}" | cut -d: -f6 || true)"
else
  TARGET_HOME="${HOME}"
fi
TARGET_HOME="${TARGET_HOME:-$HOME}"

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

echo "============================================================"
echo "  WinShell 11 Pro Installer (Ubuntu 26.04 / 24.04 LTS)"
echo "============================================================"

if [ "${EUID}" -eq 0 ] && [ -z "${SUDO_USER:-}" ]; then
  echo "WARNING: Please run ./install.sh as your normal user account, not a root login shell."
  exit 1
fi

if command -v lsb_release >/dev/null 2>&1; then
  echo "Detected OS: $(lsb_release -ds)"
fi

echo ""
echo "Step 1/5 — Hardware & KVM compatibility check"
if grep -qE '(vmx|svm)' /proc/cpuinfo; then
  echo "  [OK] Hardware virtualization (VT-x / AMD-V) detected."
else
  echo "  [WARNING] VT-x / AMD-V flag not found in /proc/cpuinfo."
  echo "            Enable virtualization in UEFI/BIOS before starting Windows 11 Pro."
fi

if [ -e /dev/kvm ]; then
  echo "  [OK] /dev/kvm device is present."
else
  echo "  [NOTE] /dev/kvm is not yet active (may appear after installing qemu-system-x86)."
fi

MISSING=()
for pkg in "${PACKAGES[@]}"; do
  if [ "${pkg}" = "qemu-system-x86" ] && dpkg-query -W -f='${Status}' "qemu-system-x86-hwe" 2>/dev/null | grep -q "install ok installed"; then
    continue
  fi
  if ! dpkg-query -W -f='${Status}' "${pkg}" 2>/dev/null | grep -q "install ok installed"; then
    MISSING+=("${pkg}")
  fi
done

echo ""
echo "Step 2/5 — Dependency review"
if [ "${#MISSING[@]}" -eq 0 ]; then
  echo "  All required Ubuntu APT packages are already installed."
else
  echo "  Missing APT packages (${#MISSING[@]}): ${MISSING[*]}"
fi

echo "  Install directory: ${INSTALL_DIR}"
echo "  Desktop launcher : ${TARGET_HOME}/Desktop/WinShell-11-Pro.desktop"
echo "  Startup behavior : Direct Windows 11 Pro launch (--direct-win11)"

if [ "${AUTO_YES}" -ne 1 ]; then
  read -r -p "Proceed with installation? [y/N] " REPLY
  case "${REPLY}" in
    [yY]|[yY][eE][sS]) ;;
    *)
      echo "Installation cancelled. No files or packages were changed."
      exit 0
      ;;
  esac
fi

if [ "${#MISSING[@]}" -gt 0 ]; then
  sudo apt update
  sudo apt install -y "${MISSING[@]}"
fi

echo ""
echo "Step 3/5 — Enabling libvirtd and configuring kvm/libvirt groups"
sudo systemctl enable --now libvirtd
sudo usermod -aG kvm,libvirt "${TARGET_USER}"

echo ""
echo "Step 4/5 — Installing WinShell 11 Pro application files"
if [ ! -f "${SCRIPT_DIR}/main.py" ]; then
  echo "ERROR: main.py was not found next to install.sh."
  echo "Download and extract winshell11-ubuntu-bundle.zip, then run ./install.sh inside winshell11/."
  exit 1
fi

sudo mkdir -p "${INSTALL_DIR}"
sudo cp -r "${SCRIPT_DIR}/." "${INSTALL_DIR}/"
sudo chown -R "${TARGET_USER}:${TARGET_USER}" "${INSTALL_DIR}"

python3 -m venv --system-site-packages "${INSTALL_DIR}/.venv"
"${INSTALL_DIR}/.venv/bin/pip" install --upgrade pip
"${INSTALL_DIR}/.venv/bin/pip" install -r "${INSTALL_DIR}/requirements.txt"

cat <<'EOF' > "${INSTALL_DIR}/run-win11.sh"
#!/usr/bin/env bash
cd /opt/winshell11
source /opt/winshell11/.venv/bin/activate
exec python3 /opt/winshell11/main.py --direct-win11 "$@"
EOF
chmod 755 "${INSTALL_DIR}/run-win11.sh"

cat <<'EOF' > "${INSTALL_DIR}/run-manager.sh"
#!/usr/bin/env bash
cd /opt/winshell11
source /opt/winshell11/.venv/bin/activate
exec python3 /opt/winshell11/main.py --manager "$@"
EOF
chmod 755 "${INSTALL_DIR}/run-manager.sh"

cat <<'EOF' > "${INSTALL_DIR}/run-app.sh"
#!/usr/bin/env bash
cd /opt/winshell11
source /opt/winshell11/.venv/bin/activate
exec python3 /opt/winshell11/main.py --launch-app "$1"
EOF
chmod 755 "${INSTALL_DIR}/run-app.sh"

echo ""
echo "Step 5/5 — Installing application icon and desktop shortcut"
sudo install -Dm644 "${INSTALL_DIR}/assets/icons/winshell11.svg" \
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

if [ -d "${TARGET_HOME}/Desktop" ]; then
  cp /usr/share/applications/winshell11.desktop "${TARGET_HOME}/Desktop/WinShell-11-Pro.desktop"
  chmod 755 "${TARGET_HOME}/Desktop/WinShell-11-Pro.desktop"
  if command -v gio >/dev/null 2>&1; then
    gio set "${TARGET_HOME}/Desktop/WinShell-11-Pro.desktop" metadata::trusted true || true
  fi
fi

echo ""
echo "============================================================"
echo "  WinShell 11 Pro installed successfully!"
echo "  Next steps:"
echo "  1. Log out and back in once so kvm/libvirt groups take effect."
echo "  2. Run unit tests: (cd ${INSTALL_DIR} && python3 -m unittest discover -s tests -v)"
echo "  3. Launch 'Windows 11 Pro (WinShell)' from your Desktop or menu."
echo "     • First launch (no VM yet): opens Setup Wizard for your genuine Win11 Pro ISO."
echo "     • After setup: boots and opens the genuine Windows 11 Pro window directly."
echo "============================================================"
