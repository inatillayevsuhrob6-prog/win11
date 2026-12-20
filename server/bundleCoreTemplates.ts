import type { BundleConfigPayload } from '../shared/types.ts';

export function buildCoreFiles(cfg: BundleConfigPayload): Record<string, string> {
  const safeVmName = cfg.vmName.replace(/[^a-zA-Z0-9_-]/g, '-');
  const graphicsModel = cfg.graphicsMode === 'spice-gl' ? 'virtio' : cfg.graphicsMode;
  const accel3d = cfg.graphicsMode === 'spice-gl' ? 'yes' : 'no';
  const networkXml =
    cfg.networkMode === 'bridge'
      ? `    <interface type="bridge">
      <source bridge="${cfg.bridgeInterface}"/>
      <model type="virtio"/>
    </interface>`
      : `    <interface type="network">
      <source network="default"/>
      <model type="virtio"/>
    </interface>`;

  return {
    'core/__init__.py': `"""Core virtualization, system inspection, and integration modules for WinShell 11 Pro."""
`,

    'core/system_checker.py': `"""Host compatibility checks for Ubuntu 24.04 LTS and KVM/QEMU."""
from __future__ import annotations

import grp
import os
import platform
import pwd
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import List


REQUIRED_APT_PACKAGES = [
    "qemu-kvm",
    "qemu-system-x86",
    "qemu-utils",
    "libvirt-daemon-system",
    "libvirt-clients",
    "virtinst",
    "virt-viewer",
    "ovmf",
    "swtpm",
    "swtpm-tools",
    "qemu-system-modules-spice",
    "spice-client-gtk",
    "freerdp3-x11",
    "libxcb-cursor0",
    "python3-libvirt",
    "python3-venv",
    "python3-pip",
]


@dataclass
class CheckResult:
    key: str
    title: str
    passed: bool
    detail: str
    severity: str = "error"  # error | warning | ok


@dataclass
class HostReport:
    ubuntu_version: str
    cpu_threads: int
    ram_total_gb: float
    free_disk_gb: float
    virtualization_flag: str
    kvm_device_present: bool
    in_kvm_group: bool
    in_libvirt_group: bool
    missing_packages: List[str] = field(default_factory=list)
    checks: List[CheckResult] = field(default_factory=list)

    @property
    def ready_for_win11(self) -> bool:
        return all(c.passed for c in self.checks if c.severity == "error")


def _read_os_release() -> str:
    os_release = Path("/etc/os-release")
    if not os_release.exists():
        return platform.platform()
    for line in os_release.read_text(encoding="utf-8", errors="replace").splitlines():
        if line.startswith("PRETTY_NAME="):
            return line.split("=", 1)[1].strip().strip('"')
    return platform.platform()


def _detect_virtualization_flag() -> str:
    cpuinfo = Path("/proc/cpuinfo")
    if not cpuinfo.exists():
        return "none"
    content = cpuinfo.read_text(encoding="utf-8", errors="replace")
    for line in content.splitlines():
        if line.startswith("flags"):
            tokens = set(line.split(":", 1)[1].split())
            if "vmx" in tokens:
                return "vmx"
            if "svm" in tokens:
                return "svm"
    return "none"


def _total_ram_gb() -> float:
    meminfo = Path("/proc/meminfo")
    if not meminfo.exists():
        return 0.0
    for line in meminfo.read_text(encoding="utf-8", errors="replace").splitlines():
        if line.startswith("MemTotal:"):
            kb = int(line.split()[1])
            return round(kb / (1024 * 1024), 1)
    return 0.0


def _free_disk_gb(target: str = "/var/lib/libvirt/images") -> float:
    path = Path(target)
    while not path.exists() and path != path.parent:
        path = path.parent
    usage = shutil.disk_usage(str(path))
    return round(usage.free / (1024 ** 3), 1)


def _user_in_group(group_name: str) -> bool:
    try:
        user = pwd.getpwuid(os.getuid()).pw_name
        group = grp.getgrnam(group_name)
        return user in group.gr_mem or os.getgid() == group.gr_gid
    except KeyError:
        return False


def _is_dpkg_installed(pkg: str) -> bool:
    if not shutil.which("dpkg-query"):
        return False
    proc = subprocess.run(
        ["dpkg-query", "-W", "-f=\${Status}", pkg],
        capture_output=True,
        text=True,
        shell=False,
        check=False,
    )
    return proc.returncode == 0 and "install ok installed" in proc.stdout


def recommend_vm_resources(cpu_threads: int, ram_total_gb: float, free_disk_gb: float) -> dict:
    """Compute conservative defaults leaving Ubuntu host responsive."""
    cpu = max(2, min(cpu_threads // 2, 8))
    ram = max(4, min(int(ram_total_gb // 2), 16))
    if ram_total_gb <= 8:
        ram = 4
    disk = 64 if free_disk_gb < 120 else min(120, max(64, int(free_disk_gb * 0.45)))
    return {"cpu_cores": cpu, "ram_gb": ram, "disk_gb": disk}


def inspect_host() -> HostReport:
    ubuntu_version = _read_os_release()
    cpu_threads = os.cpu_count() or 1
    ram_total = _total_ram_gb()
    free_disk = _free_disk_gb()
    virt_flag = _detect_virtualization_flag()
    kvm_present = Path("/dev/kvm").exists()
    in_kvm = _user_in_group("kvm")
    in_libvirt = _user_in_group("libvirt")
    missing = [pkg for pkg in REQUIRED_APT_PACKAGES if not _is_dpkg_installed(pkg)]

    checks = [
        CheckResult(
            key="root_guard",
            title="Non-root execution",
            passed=os.geteuid() != 0,
            detail="GUI should run as a regular Ubuntu user in kvm/libvirt groups."
            if os.geteuid() != 0
            else "Running as root is discouraged for security reasons.",
            severity="warning",
        ),
        CheckResult(
            key="ubuntu_release",
            title="Ubuntu LTS release",
            passed=("26.04" in ubuntu_version) or ("24.04" in ubuntu_version),
            detail=f"{ubuntu_version} (supported LTS)" if (("26.04" in ubuntu_version) or ("24.04" in ubuntu_version)) else ubuntu_version,
            severity="warning",
        ),
        CheckResult(
            key="cpu_virt",
            title="CPU virtualization extensions",
            passed=virt_flag in {"vmx", "svm"},
            detail=f"Detected flag: {virt_flag}" if virt_flag != "none" else "Enable VT-x / AMD-V in UEFI firmware.",
            severity="error",
        ),
        CheckResult(
            key="kvm_device",
            title="KVM kernel device (/dev/kvm)",
            passed=kvm_present,
            detail="Available" if kvm_present else "Missing /dev/kvm device node.",
            severity="error",
        ),
        CheckResult(
            key="ram",
            title="Host RAM capacity",
            passed=ram_total >= 8.0,
            detail=f"{ram_total:.1f} GB detected (16 GB+ recommended for smooth multitasking).",
            severity="error",
        ),
        CheckResult(
            key="storage",
            title="Available storage",
            passed=free_disk >= 64.0,
            detail=f"{free_disk:.1f} GB free (64 GB minimum required for Windows 11 Pro).",
            severity="error",
        ),
        CheckResult(
            key="groups",
            title="kvm and libvirt group membership",
            passed=in_kvm and in_libvirt,
            detail="Configured" if (in_kvm and in_libvirt) else "Run: sudo usermod -aG kvm,libvirt $USER",
            severity="warning",
        ),
        CheckResult(
            key="packages",
            title="Required Ubuntu 24.04 packages",
            passed=len(missing) == 0,
            detail="All required packages installed." if not missing else f"Missing: {', '.join(missing)}",
            severity="error",
        ),
    ]

    return HostReport(
        ubuntu_version=ubuntu_version,
        cpu_threads=cpu_threads,
        ram_total_gb=ram_total,
        free_disk_gb=free_disk,
        virtualization_flag=virt_flag,
        kvm_device_present=kvm_present,
        in_kvm_group=in_kvm,
        in_libvirt_group=in_libvirt,
        missing_packages=missing,
        checks=checks,
    )
`,

    'core/libvirt_manager.py': `"""Safe libvirt XML generation and domain lifecycle control."""
from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional
from xml.sax.saxutils import escape

try:
    import libvirt  # type: ignore
except ImportError:
    libvirt = None  # Allows unit tests and UI preview without python3-libvirt installed


VM_NAME_PATTERN = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_-]{1,48}$")
OVMF_CODE_SECBOOT = "/usr/share/OVMF/OVMF_CODE_4M.ms.fd"
OVMF_VARS_SECBOOT = "/usr/share/OVMF/OVMF_VARS_4M.ms.fd"


def validate_vm_name(name: str) -> str:
    if not VM_NAME_PATTERN.match(name):
        raise ValueError(
            "VM name must be 2-49 characters, start with alphanumeric, and contain only letters, digits, '-' or '_'."
        )
    return name


def validate_positive_int(value: int, field_name: str, minimum: int, maximum: int) -> int:
    if not isinstance(value, int) or value < minimum or value > maximum:
        raise ValueError(f"{field_name} must be an integer between {minimum} and {maximum}.")
    return value


def validate_disk_path(path_str: str) -> str:
    expanded = str(Path(path_str).expanduser())
    if ".." in Path(expanded).parts:
        raise ValueError("Path traversal segments ('..') are not allowed.")
    if expanded in {"/", "/boot", "/etc", "/usr", "/bin", "/sbin"}:
        raise ValueError(f"Refusing to target protected system path: {expanded}")
    return expanded


@dataclass
class VmSpec:
    name: str = "${safeVmName}"
    cpu_cores: int = ${cfg.cpuCores}
    ram_gb: int = ${cfg.ramGb}
    disk_gb: int = ${cfg.diskGb}
    disk_path: str = "${cfg.diskPath}"
    iso_path: Optional[str] = "${cfg.isoPath}"
    virtio_iso_path: Optional[str] = None
    graphics_mode: str = "${graphicsModel}"
    accel_3d: str = "${accel3d}"
    network_mode: str = "${cfg.networkMode}"
    bridge_interface: str = "${cfg.bridgeInterface}"
    secure_boot: bool = ${cfg.secureBootEnabled ? 'True' : 'False'}
    tpm2_enabled: bool = ${cfg.tpm2Enabled ? 'True' : 'False'}
    usb_rules: List[dict] | None = None


def _build_usb_hostdev_xml(usb_rules: Optional[List[dict]]) -> str:
    if not usb_rules:
        return ""
    blocks = []
    for rule in usb_rules:
        if not rule.get("enabled"):
            continue
        vid = str(rule.get("vendor_id", "")).lower().replace("0x", "")
        pid = str(rule.get("product_id", "")).lower().replace("0x", "")
        if not re.match(r"^[0-9a-f]{4}$", vid) or not re.match(r"^[0-9a-f]{4}$", pid):
            continue
        blocks.append(f"""    <hostdev mode="subsystem" type="usb" managed="yes">
      <source>
        <vendor id="0x{vid}"/>
        <product id="0x{pid}"/>
      </source>
    </hostdev>""")
    return "\\n".join(blocks)


def generate_domain_xml(spec: VmSpec) -> str:
    """Generate a Windows 11 Pro compatible libvirt Q35/UEFI/TPM2 domain XML definition."""
    name = validate_vm_name(spec.name)
    cpus = validate_positive_int(spec.cpu_cores, "cpu_cores", 2, 64)
    ram_mib = validate_positive_int(spec.ram_gb, "ram_gb", 4, 256) * 1024
    disk_path = escape(validate_disk_path(spec.disk_path))

    secure_boot_attr = ' secure="yes"' if spec.secure_boot else ""
    loader_block = f"""  <os>
    <type arch="x86_64" machine="q35">hvm</type>
    <loader readonly="yes"{secure_boot_attr} type="pflash">{OVMF_CODE_SECBOOT}</loader>
    <nvram template="{OVMF_VARS_SECBOOT}">/var/lib/libvirt/qemu/nvram/{escape(name)}_VARS.fd</nvram>
    <boot dev="hd"/>
    <boot dev="cdrom"/>
  </os>"""

    tpm_block = (
        """    <tpm model="tpm-crb">
      <backend type="emulator" version="2.0"/>
    </tpm>"""
        if spec.tpm2_enabled
        else ""
    )

    iso_block = ""
    if spec.iso_path:
        safe_iso = escape(validate_disk_path(spec.iso_path))
        iso_block = f"""    <disk type="file" device="cdrom">
      <driver name="qemu" type="raw"/>
      <source file="{safe_iso}"/>
      <target dev="sda" bus="sata"/>
      <readonly/>
    </disk>"""

    virtio_block = ""
    if spec.virtio_iso_path:
        safe_vio = escape(validate_disk_path(spec.virtio_iso_path))
        virtio_block = f"""    <disk type="file" device="cdrom">
      <driver name="qemu" type="raw"/>
      <source file="{safe_vio}"/>
      <target dev="sdb" bus="sata"/>
      <readonly/>
    </disk>"""

    accel = "yes" if spec.accel_3d == "yes" else "no"
    model = spec.graphics_mode if spec.graphics_mode in {"virtio", "qxl"} else "virtio"
    net_xml = """${networkXml}"""
    usb_xml = _build_usb_hostdev_xml(spec.usb_rules)

    return f"""<domain type="kvm">
  <name>{escape(name)}</name>
  <memory unit="MiB">{ram_mib}</memory>
  <currentMemory unit="MiB">{ram_mib}</currentMemory>
  <vcpu placement="static">{cpus}</vcpu>
{loader_block}
  <features>
    <acpi/>
    <apic/>
    <hyperv mode="custom">
      <relaxed state="on"/>
      <vapic state="on"/>
      <spinlocks state="on" retries="8191"/>
      <vpindex state="on"/>
      <synic state="on"/>
      <stimer state="on"/>
    </hyperv>
    <smm state="on"/>
  </features>
  <cpu mode="host-passthrough" check="none" migratable="on">
    <topology sockets="1" dies="1" cores="{cpus}" threads="1"/>
  </cpu>
  <clock offset="localtime">
    <timer name="rtc" tickpolicy="catchup"/>
    <timer name="pit" tickpolicy="delay"/>
    <timer name="hpet" present="no"/>
    <timer name="hypervclock" present="yes"/>
  </clock>
  <on_poweroff>destroy</on_poweroff>
  <on_reboot>restart</on_reboot>
  <on_crash>destroy</on_crash>
  <devices>
    <emulator>/usr/bin/qemu-system-x86_64</emulator>
    <disk type="file" device="disk">
      <driver name="qemu" type="qcow2" cache="writeback" discard="unmap"/>
      <source file="{disk_path}"/>
      <target dev="vda" bus="virtio"/>
    </disk>
{iso_block}
{virtio_block}
{net_xml}
    <graphics type="spice" autoport="yes" listen="127.0.0.1">
      <image compression="off"/>
      <gl enable="{accel}"/>
    </graphics>
    <video>
      <model type="{model}" heads="1" primary="yes">
        <acceleration accel3d="{accel}"/>
      </model>
    </video>
    <channel type="spicevmc">
      <target type="virtio" name="com.redhat.spice.0"/>
    </channel>
    <channel type="spiceport">
      <source channel="org.spice-space.webdav.0"/>
      <target type="virtio" name="org.spice-space.webdav.0"/>
    </channel>
    <sound model="ich9"/>
    <memballoon model="virtio"/>
{tpm_block}
{usb_xml}
  </devices>
</domain>
"""


class LibvirtManager:
    """Thin, safe wrapper around qemu:///system."""

    def __init__(self, uri: str = "qemu:///system") -> None:
        self.uri = uri
        self._conn = None

    def connect(self):
        if libvirt is None:
            raise RuntimeError("python3-libvirt is not installed. Run scripts/install_ubuntu24.sh first.")
        if self._conn is None or not self._conn.isAlive():
            self._conn = libvirt.open(self.uri)
            if self._conn is None:
                raise RuntimeError(f"Failed to open libvirt connection to {self.uri}.")
        return self._conn

    def create_disk_image(self, path: str, size_gb: int) -> None:
        safe_path = validate_disk_path(path)
        size = validate_positive_int(size_gb, "size_gb", 64, 2000)
        target = Path(safe_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            raise FileExistsError(f"Refusing to overwrite existing disk image: {safe_path}")
        subprocess.run(
            ["qemu-img", "create", "-f", "qcow2", safe_path, f"{size}G"],
            shell=False,
            check=True,
        )

    def define_domain(self, spec: VmSpec) -> None:
        xml = generate_domain_xml(spec)
        conn = self.connect()
        conn.defineXML(xml)

    def get_state(self, name: str) -> str:
        safe_name = validate_vm_name(name)
        conn = self.connect()
        dom = conn.lookupByName(safe_name)
        state, _ = dom.state()
        mapping = {
            1: "running",
            3: "paused",
            4: "shutdown",
            5: "stopped",
            6: "crashed",
        }
        return mapping.get(state, "unknown")

    def start(self, name: str) -> None:
        safe_name = validate_vm_name(name)
        self.connect().lookupByName(safe_name).create()

    def graceful_shutdown(self, name: str) -> None:
        safe_name = validate_vm_name(name)
        self.connect().lookupByName(safe_name).shutdown()

    def reboot(self, name: str) -> None:
        safe_name = validate_vm_name(name)
        self.connect().lookupByName(safe_name).reboot(0)

    def force_stop(self, name: str) -> None:
        safe_name = validate_vm_name(name)
        self.connect().lookupByName(safe_name).destroy()

    def list_snapshots(self, name: str) -> List[str]:
        safe_name = validate_vm_name(name)
        return self.connect().lookupByName(safe_name).snapshotListNames()

    def create_snapshot(self, name: str, snap_name: str, description: str) -> None:
        safe_name = validate_vm_name(name)
        safe_snap = validate_vm_name(snap_name)
        snap_xml = f"""<domainsnapshot>
  <name>{escape(safe_snap)}</name>
  <description>{escape(description)}</description>
</domainsnapshot>"""
        self.connect().lookupByName(safe_name).snapshotCreateXML(snap_xml, 0)

    def revert_snapshot(self, name: str, snap_name: str) -> None:
        safe_name = validate_vm_name(name)
        safe_snap = validate_vm_name(snap_name)
        dom = self.connect().lookupByName(safe_name)
        snap = dom.snapshotLookupByName(safe_snap)
        dom.revertToSnapshot(snap)

    def delete_snapshot(self, name: str, snap_name: str) -> None:
        safe_name = validate_vm_name(name)
        safe_snap = validate_vm_name(snap_name)
        dom = self.connect().lookupByName(safe_name)
        snap = dom.snapshotLookupByName(safe_snap)
        snap.delete()
`,

    'core/vm_manager.py': `"""High-level orchestration layer between WinShell 11 Pro UI and libvirt."""
from __future__ import annotations

from core.libvirt_manager import LibvirtManager, VmSpec


class VmManager:
    def __init__(self, libvirt_mgr: LibvirtManager) -> None:
        self.libvirt = libvirt_mgr

    def provision(self, spec: VmSpec) -> None:
        """Create qcow2 image (if absent) and register UEFI + Secure Boot + TPM 2.0 domain."""
        self.libvirt.create_disk_image(spec.disk_path, spec.disk_gb)
        self.libvirt.define_domain(spec)

    def status(self, vm_name: str) -> str:
        return self.libvirt.get_state(vm_name)

    def start(self, vm_name: str) -> None:
        self.libvirt.start(vm_name)

    def stop(self, vm_name: str, force: bool = False) -> None:
        if force:
            self.libvirt.force_stop(vm_name)
        else:
            self.libvirt.graceful_shutdown(vm_name)

    def restart(self, vm_name: str) -> None:
        self.libvirt.reboot(vm_name)
`,

    'core/windows_manager.py': `"""Helpers for verifying genuine Windows 11 Pro installation media."""
from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Optional


OFFICIAL_WINDOWS_11_URL = "https://www.microsoft.com/software-download/windows11"
MIN_ISO_BYTES = 4 * 1024 * 1024 * 1024  # 4 GiB sanity floor for Win11 x64 ISO


def compute_sha256(file_path: str, chunk_size: int = 4 * 1024 * 1024) -> str:
    """Stream-hash a user-selected Windows 11 Pro ISO without loading it into memory."""
    path = Path(file_path).expanduser().resolve()
    if not path.is_file():
        raise FileNotFoundError(f"ISO file not found: {path}")
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(chunk_size):
            digest.update(chunk)
    return digest.hexdigest()


def verify_iso_candidate(file_path: str, expected_sha256: Optional[str] = None) -> dict:
    path = Path(file_path).expanduser().resolve()
    if not path.is_file():
        return {"valid": False, "reason": "Selected ISO path does not exist."}
    if path.suffix.lower() != ".iso":
        return {"valid": False, "reason": "Selected file must have a .iso extension."}
    size = path.stat().st_size
    if size < MIN_ISO_BYTES:
        return {"valid": False, "reason": "File appears too small to be a genuine Windows 11 Pro x64 ISO."}
    actual_hash = compute_sha256(str(path))
    if expected_sha256 and actual_hash.lower() != expected_sha256.strip().lower():
        return {
            "valid": False,
            "sha256": actual_hash,
            "reason": "SHA-256 mismatch against provided Microsoft checksum.",
        }
    return {"valid": True, "size_bytes": size, "sha256": actual_hash, "reason": "ISO structure ready."}
`,

    'core/resource_monitor.py': `"""Host CPU, RAM, and disk utilization sampler for WinShell 11 Pro."""
from __future__ import annotations

import shutil
from dataclasses import dataclass
from pathlib import Path


@dataclass
class HostMetrics:
    ram_used_gb: float
    ram_total_gb: float
    ram_percent: float
    disk_free_gb: float
    load_avg_1m: float


def sample_host_metrics(storage_path: str = "/var/lib/libvirt/images") -> HostMetrics:
    mem_total_kb = 0
    mem_avail_kb = 0
    meminfo = Path("/proc/meminfo")
    if meminfo.exists():
        for line in meminfo.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.startswith("MemTotal:"):
                mem_total_kb = int(line.split()[1])
            elif line.startswith("MemAvailable:"):
                mem_avail_kb = int(line.split()[1])
    total_gb = mem_total_kb / (1024 * 1024) if mem_total_kb else 0.0
    used_gb = (mem_total_kb - mem_avail_kb) / (1024 * 1024) if mem_total_kb else 0.0
    ram_pct = round((used_gb / total_gb) * 100, 1) if total_gb else 0.0

    target = Path(storage_path)
    while not target.exists() and target != target.parent:
        target = target.parent
    free_gb = shutil.disk_usage(str(target)).free / (1024 ** 3)

    load_1m = 0.0
    loadavg = Path("/proc/loadavg")
    if loadavg.exists():
        load_1m = float(loadavg.read_text(encoding="utf-8").split()[0])

    return HostMetrics(
        ram_used_gb=round(used_gb, 1),
        ram_total_gb=round(total_gb, 1),
        ram_percent=ram_pct,
        disk_free_gb=round(free_gb, 1),
        load_avg_1m=load_1m,
    )
`,

    'core/integration_manager.py': `"""SPICE viewer and FreeRDP 3 RemoteApp integration helpers."""
from __future__ import annotations

import shutil
import subprocess
from typing import List


def detect_rdp_client() -> str:
    """Prefer FreeRDP 3 on Ubuntu 24.04 LTS."""
    for candidate in ("xfreerdp3", "wlfreerdp3", "xfreerdp"):
        if shutil.which(candidate):
            return candidate
    raise FileNotFoundError("No FreeRDP client found. Install freerdp3-x11 or freerdp3-wayland.")


def build_spice_command(uri: str, vm_name: str, fullscreen: bool = False) -> List[str]:
    cmd = ["virt-viewer", "--connect", uri, "--attach", "--wait", vm_name]
    if fullscreen:
        cmd.append("--full-screen")
    return cmd


def launch_spice_desktop(uri: str, vm_name: str, fullscreen: bool = False) -> subprocess.Popen:
    cmd = build_spice_command(uri, vm_name, fullscreen=fullscreen)
    return subprocess.Popen(cmd, shell=False)
`,

    'core/app_detector.py': `"""Real Windows application detection inside a KVM/libvirt Windows 11 Pro guest."""
from __future__ import annotations

import base64
import json
import re
import shutil
import subprocess
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from core.integration_manager import build_spice_command, detect_rdp_client
from core.libvirt_manager import validate_vm_name


KNOWN_CANDIDATE_PATHS: Dict[str, List[str]] = {
    "google-chrome": [
        r"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        r"C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    ],
    "ms-edge": [
        r"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        r"C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    ],
    "ms-store": ["ms-windows-store://home"],
    "telegram-win": [
        r"C:\\Users\\%USERNAME%\\AppData\\Roaming\\Telegram Desktop\\Telegram.exe",
    ],
    "vscode": [
        r"C:\\Users\\%USERNAME%\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe",
        r"C:\\Program Files\\Microsoft VS Code\\Code.exe",
    ],
    "steam-win": [r"C:\\Program Files (x86)\\Steam\\steam.exe"],
}

FORBIDDEN_EXEC_CHARS = re.compile(r"[;&|\`$\\r\\n]")


@dataclass
class AppDetectionResult:
    app_id: str
    installed: bool
    executable_path: Optional[str]
    candidate_paths: List[str] = field(default_factory=list)
    guest_agent_available: bool = False
    launch_mode: str = "unavailable"  # remoteapp | spice-desktop | unavailable
    diagnostic: str = ""
    command: List[str] = field(default_factory=list)


def validate_windows_executable(exec_path: str) -> str:
    cleaned = exec_path.strip()
    if not cleaned or ".." in cleaned or FORBIDDEN_EXEC_CHARS.search(cleaned):
        raise ValueError("Unsafe or invalid Windows executable path.")
    return cleaned


def _guest_exec_exists(vm_name: str, win_path: str) -> Optional[bool]:
    """Query qemu-guest-agent via virsh to check if a Windows file really exists."""
    virsh = shutil.which("virsh")
    if not virsh:
        return None
    safe_vm = validate_vm_name(vm_name)
    safe_path = validate_windows_executable(win_path)
    payload = json.dumps(
        {
            "execute": "guest-exec",
            "arguments": {
                "path": r"C:\\Windows\\System32\\cmd.exe",
                "arg": ["/c", f'if exist "{safe_path}" (echo WINSHELL_FOUND) else (echo WINSHELL_MISSING)'],
                "capture-output": True,
            },
        }
    )
    proc = subprocess.run(
        [virsh, "--connect", "qemu:///system", "qemu-agent-command", safe_vm, payload],
        capture_output=True,
        text=True,
        shell=False,
        check=False,
        timeout=5,
    )
    if proc.returncode != 0:
        return None
    try:
        pid = json.loads(proc.stdout)["return"]["pid"]
        status_payload = json.dumps({"execute": "guest-exec-status", "arguments": {"pid": pid}})
        st = subprocess.run(
            [virsh, "--connect", "qemu:///system", "qemu-agent-command", safe_vm, status_payload],
            capture_output=True,
            text=True,
            shell=False,
            check=False,
            timeout=5,
        )
        if st.returncode != 0:
            return None
        out_b64 = json.loads(st.stdout)["return"].get("out-data", "")
        decoded = base64.b64decode(out_b64).decode("utf-8", errors="replace")
        if "WINSHELL_FOUND" in decoded:
            return True
        if "WINSHELL_MISSING" in decoded:
            return False
    except (KeyError, ValueError, json.JSONDecodeError):
        return None
    return None


def _build_safe_rdp_or_spice_cmd(
    vm_name: str,
    seamless_supported: bool,
    executable_path: Optional[str],
    host_ip: Optional[str],
    username: Optional[str],
) -> tuple[str, List[str]]:
    if seamless_supported and executable_path and host_ip and username:
        try:
            rdp_bin = detect_rdp_client()
            return (
                "remoteapp",
                [
                    rdp_bin,
                    f"/v:{host_ip}",
                    f"/u:{username}",
                    "/dynamic-resolution",
                    "/cert:tofu",
                    f"/app:||program:{executable_path}",
                ],
            )
        except FileNotFoundError:
            pass
    return ("spice-desktop", build_spice_command("qemu:///system", vm_name, fullscreen=False))


def detect_windows_app(
    vm_name: str,
    app_id: str,
    configured_path: str = "",
    seamless_supported: bool = True,
    host_ip: Optional[str] = None,
    username: Optional[str] = None,
    probe_fn=None,
) -> AppDetectionResult:
    """Verify whether a genuine Windows application exists before launching it."""
    safe_vm = validate_vm_name(vm_name)
    candidates = list(KNOWN_CANDIDATE_PATHS.get(app_id, []))
    if configured_path:
        validated = validate_windows_executable(configured_path)
        if validated not in candidates:
            candidates.insert(0, validated)

    # Microsoft Store is a genuine UWP Windows package — never redirect to an HTTP website.
    if app_id == "ms-store":
        cmd = build_spice_command("qemu:///system", safe_vm, fullscreen=False)
        return AppDetectionResult(
            app_id=app_id,
            installed=False,
            executable_path="ms-windows-store://home",
            candidate_paths=["ms-windows-store://home"],
            guest_agent_available=False,
            launch_mode="spice-desktop",
            diagnostic=(
                "Microsoft Store must open inside Windows 11 Pro via SPICE desktop. "
                "If unavailable inside the guest, run Get-AppxPackage *WindowsStore* in PowerShell."
            ),
            command=cmd,
        )

    checker = probe_fn or _guest_exec_exists
    saw_agent_response = False
    for path_candidate in candidates:
        found = checker(safe_vm, path_candidate)
        if found is not None:
            saw_agent_response = True
        if found is True:
            mode, cmd = _build_safe_rdp_or_spice_cmd(
                safe_vm, seamless_supported, path_candidate, host_ip, username
            )
            return AppDetectionResult(
                app_id=app_id,
                installed=True,
                executable_path=path_candidate,
                candidate_paths=candidates,
                guest_agent_available=True,
                launch_mode=mode,
                diagnostic=f"Verified executable inside {safe_vm}: {path_candidate}",
                command=cmd,
            )

    if saw_agent_response:
        extra = (
            " Download the official installer from https://www.google.com/chrome/ and install it inside Windows 11 Pro."
            if app_id == "google-chrome"
            else " Install the application inside Windows 11 Pro from its official source first."
        )
        return AppDetectionResult(
            app_id=app_id,
            installed=False,
            executable_path=None,
            candidate_paths=candidates,
            guest_agent_available=True,
            launch_mode="unavailable",
            diagnostic=f"Executable not found in guest Windows 11 Pro VM.{extra}",
            command=[],
        )

    return AppDetectionResult(
        app_id=app_id,
        installed=False,
        executable_path=None,
        candidate_paths=candidates,
        guest_agent_available=False,
        launch_mode="spice-desktop",
        diagnostic=(
            "qemu-guest-agent did not respond; cannot verify whether the executable is installed. "
            "Open the full Windows 11 Pro desktop via SPICE to check manually."
        ),
        command=build_spice_command("qemu:///system", safe_vm, fullscreen=False),
    )
`,
  };
}
