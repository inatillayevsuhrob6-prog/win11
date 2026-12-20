import type { BundleConfigPayload } from '../shared/types.ts';

export function buildUiAndAssetFiles(cfg: BundleConfigPayload): Record<string, string> {
  return {
    'ui/__init__.py': `"""PySide6 graphical interface modules for WinShell 11 Pro."""
`,

    'ui/main_window.py': `"""Main application shell combining sidebar rail, themes, and views."""
from __future__ import annotations

from typing import Callable

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QPushButton,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from core.libvirt_manager import LibvirtManager
from core.vm_manager import VmManager
from database.database import WinShellDatabase
from ui.app_center import AppCenterWidget
from ui.dashboard import DashboardWidget
from ui.settings import SettingsWidget
from ui.setup_wizard import SetupWizardWidget


class MainWindow(QMainWindow):
    def __init__(self, db: WinShellDatabase, theme_loader: Callable[[str], None]) -> None:
        super().__init__()
        self.db = db
        self.theme_loader = theme_loader
        self.libvirt_mgr = LibvirtManager()
        self.vm_mgr = VmManager(self.libvirt_mgr)

        self.setWindowTitle("WinShell 11 Pro")
        self.resize(1280, 800)

        root = QWidget()
        layout = QHBoxLayout(root)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        sidebar = QFrame()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(240)
        sb_layout = QVBoxLayout(sidebar)
        sb_layout.setContentsMargins(16, 20, 16, 20)
        sb_layout.setSpacing(6)

        brand = QLabel("WinShell 11 Pro")
        brand.setObjectName("BrandTitle")
        sb_layout.addWidget(brand)

        subtitle = QLabel("Ubuntu 26.04 / 24.04 LTS")
        subtitle.setObjectName("MutedText")
        sb_layout.addWidget(subtitle)
        sb_layout.addSpacing(14)

        self.stack = QStackedWidget()
        self.dashboard = DashboardWidget(db=self.db, vm_mgr=self.vm_mgr)
        self.wizard = SetupWizardWidget(db=self.db)
        self.app_center = AppCenterWidget(db=self.db)
        self.settings = SettingsWidget(db=self.db, on_theme_toggle=self.toggle_theme)

        self.stack.addWidget(self.dashboard)
        self.stack.addWidget(self.wizard)
        self.stack.addWidget(self.app_center)
        self.stack.addWidget(self.settings)

        nav_items = [
            ("Dashboard", 0),
            ("Setup Wizard", 1),
            ("Application Center", 2),
            ("Settings & Shared Files", 3),
        ]
        self.nav_buttons = []
        for label, index in nav_items:
            btn = QPushButton(label)
            btn.setObjectName("NavButton")
            btn.setCheckable(True)
            btn.setCursor(Qt.PointingHandCursor)
            btn.clicked.connect(lambda checked=False, i=index: self.switch_page(i))
            sb_layout.addWidget(btn)
            self.nav_buttons.append(btn)

        sb_layout.addStretch(1)

        theme_btn = QPushButton("Toggle Light / Dark")
        theme_btn.setObjectName("SecondaryButton")
        theme_btn.clicked.connect(self.toggle_theme)
        sb_layout.addWidget(theme_btn)

        layout.addWidget(sidebar)
        layout.addWidget(self.stack, 1)
        self.setCentralWidget(root)
        self.switch_page(0)

    def switch_page(self, index: int) -> None:
        self.stack.setCurrentIndex(index)
        for i, btn in enumerate(self.nav_buttons):
            btn.setChecked(i == index)

    def toggle_theme(self) -> None:
        current = self.db.get_setting("theme", "dark")
        next_mode = "light" if current == "dark" else "dark"
        self.db.set_setting("theme", next_mode)
        self.theme_loader(next_mode)
`,

    'ui/dashboard.py': `"""Primary VM control dashboard and host resource monitor."""
from __future__ import annotations

from PySide6.QtCore import QTimer
from PySide6.QtWidgets import (
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QMessageBox,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from core.integration_manager import launch_spice_desktop
from core.resource_monitor import sample_host_metrics
from core.vm_manager import VmManager
from database.database import WinShellDatabase


class DashboardWidget(QWidget):
    def __init__(self, db: WinShellDatabase, vm_mgr: VmManager) -> None:
        super().__init__()
        self.db = db
        self.vm_mgr = vm_mgr
        self.vm_name = db.get_setting("vm_name", "${cfg.vmName.replace(/[^a-zA-Z0-9_-]/g, '-')}")

        outer = QVBoxLayout(self)
        outer.setContentsMargins(28, 28, 28, 28)
        outer.setSpacing(20)

        title = QLabel("Windows 11 Pro Control Center")
        title.setObjectName("PageTitle")
        outer.addWidget(title)

        self.status_label = QLabel(f"VM: {self.vm_name} · Status: Checking libvirt...")
        self.status_label.setObjectName("MutedText")
        outer.addWidget(self.status_label)

        actions = QHBoxLayout()
        start_btn = QPushButton("Start Windows")
        start_btn.setObjectName("PrimaryButton")
        start_btn.clicked.connect(self._start_vm)

        stop_btn = QPushButton("Stop Windows")
        stop_btn.setObjectName("SecondaryButton")
        stop_btn.clicked.connect(self._stop_vm)

        restart_btn = QPushButton("Restart VM")
        restart_btn.setObjectName("SecondaryButton")
        restart_btn.clicked.connect(self._restart_vm)

        desktop_btn = QPushButton("Open Full Desktop (SPICE)")
        desktop_btn.setObjectName("SecondaryButton")
        desktop_btn.clicked.connect(self._open_spice)

        actions.addWidget(start_btn)
        actions.addWidget(stop_btn)
        actions.addWidget(restart_btn)
        actions.addWidget(desktop_btn)
        actions.addStretch(1)
        outer.addLayout(actions)

        grid = QGridLayout()
        grid.setSpacing(14)

        self.ram_card_val = QLabel("--")
        self.disk_card_val = QLabel("--")
        self.load_card_val = QLabel("--")
        self.alloc_card_val = QLabel(
            f"{db.get_setting('cpu_cores', '4')} vCPU · {db.get_setting('ram_gb', '8')} GB RAM"
        )

        metrics = [
            ("Host Memory Used", self.ram_card_val),
            ("Storage Free", self.disk_card_val),
            ("Host Load (1m)", self.load_card_val),
            ("VM Allocation", self.alloc_card_val),
        ]
        for idx, (label_text, val_label) in enumerate(metrics):
            card = QFrame()
            card.setObjectName("SurfaceCard")
            cl = QVBoxLayout(card)
            cl.setContentsMargins(18, 16, 18, 16)
            lbl = QLabel(label_text)
            lbl.setObjectName("MutedText")
            val_label.setObjectName("MetricValue")
            cl.addWidget(lbl)
            cl.addWidget(val_label)
            grid.addWidget(card, idx // 2, idx % 2)

        outer.addLayout(grid)
        outer.addStretch(1)

        self.timer = QTimer(self)
        self.timer.timeout.connect(self.refresh_metrics)
        self.timer.start(3000)
        self.refresh_metrics()

    def refresh_metrics(self) -> None:
        m = sample_host_metrics()
        self.ram_card_val.setText(f"{m.ram_used_gb:.1f} / {m.ram_total_gb:.1f} GB ({m.ram_percent:.0f}%)")
        self.disk_card_val.setText(f"{m.disk_free_gb:.1f} GB free")
        self.load_card_val.setText(f"{m.load_avg_1m:.2f}")
        try:
            state = self.vm_mgr.status(self.vm_name)
            self.status_label.setText(f"VM: {self.vm_name} · Status: {state}")
        except Exception as exc:
            self.status_label.setText(f"VM: {self.vm_name} · libvirt unavailable ({exc})")

    def _start_vm(self) -> None:
        self._run_action(lambda: self.vm_mgr.start(self.vm_name), "Start VM")

    def _stop_vm(self) -> None:
        self._run_action(lambda: self.vm_mgr.stop(self.vm_name, force=False), "Stop VM")

    def _restart_vm(self) -> None:
        self._run_action(lambda: self.vm_mgr.restart(self.vm_name), "Restart VM")

    def _open_spice(self) -> None:
        self._run_action(
            lambda: launch_spice_desktop("qemu:///system", self.vm_name, fullscreen=False),
            "Open SPICE Viewer",
        )

    def _run_action(self, fn, title: str) -> None:
        try:
            fn()
            self.refresh_metrics()
        except Exception as exc:
            QMessageBox.warning(self, title, str(exc))
`,

    'ui/setup_wizard.py': `"""11-step host compatibility and Windows 11 Pro setup view."""
from __future__ import annotations

from PySide6.QtWidgets import (
    QFrame,
    QLabel,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from core.system_checker import inspect_host, recommend_vm_resources
from database.database import WinShellDatabase


class SetupWizardWidget(QWidget):
    def __init__(self, db: WinShellDatabase) -> None:
        super().__init__()
        self.db = db

        outer = QVBoxLayout(self)
        outer.setContentsMargins(28, 28, 28, 28)
        outer.setSpacing(16)

        title = QLabel("First-Run Compatibility Wizard")
        title.setObjectName("PageTitle")
        outer.addWidget(title)

        sub = QLabel(
            "Validates Ubuntu 26.04 / 24.04 LTS, VT-x/AMD-V, KVM permissions, RAM, storage, and required packages."
        )
        sub.setObjectName("MutedText")
        outer.addWidget(sub)

        refresh_btn = QPushButton("Re-run Host Compatibility Checks")
        refresh_btn.setObjectName("PrimaryButton")
        refresh_btn.clicked.connect(self.run_checks)
        outer.addWidget(refresh_btn)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        self.container = QWidget()
        self.checks_layout = QVBoxLayout(self.container)
        self.checks_layout.setSpacing(10)
        scroll.setWidget(self.container)
        outer.addWidget(scroll, 1)

        self.run_checks()

    def run_checks(self) -> None:
        while self.checks_layout.count():
            item = self.checks_layout.takeAt(0)
            widget = item.widget()
            if widget:
                widget.deleteLater()

        report = inspect_host()
        rec = recommend_vm_resources(report.cpu_threads, report.ram_total_gb, report.free_disk_gb)

        summary = QFrame()
        summary.setObjectName("SurfaceCard")
        sl = QVBoxLayout(summary)
        sl.setContentsMargins(16, 14, 16, 14)
        status_text = "Ready for Windows 11 Pro VM" if report.ready_for_win11 else "Action needed before provisioning"
        sl.addWidget(QLabel(f"Host Result: {status_text}"))
        sl.addWidget(
            QLabel(
                f"Recommended VM: {rec['cpu_cores']} vCPU · {rec['ram_gb']} GB RAM · {rec['disk_gb']} GB qcow2"
            )
        )
        self.checks_layout.addWidget(summary)

        for check in report.checks:
            card = QFrame()
            card.setObjectName("SurfaceCard")
            cl = QVBoxLayout(card)
            cl.setContentsMargins(16, 12, 16, 12)
            state = "PASS" if check.passed else check.severity.upper()
            cl.addWidget(QLabel(f"[{state}] {check.title}"))
            detail = QLabel(check.detail)
            detail.setObjectName("MutedText")
            detail.setWordWrap(True)
            cl.addWidget(detail)
            self.checks_layout.addWidget(card)

        self.checks_layout.addStretch(1)
`,

    'ui/app_center.py': `"""Verified Application Center with real guest detection and safe launch controls."""
from __future__ import annotations

import subprocess

from PySide6.QtCore import QUrl
from PySide6.QtGui import QDesktopServices
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from core.app_detector import detect_windows_app
from database.database import WinShellDatabase
from services.download_manager import is_verified_official_url


class AppCenterWidget(QWidget):
    def __init__(self, db: WinShellDatabase) -> None:
        super().__init__()
        self.db = db
        self.vm_name = db.get_setting("vm_name", "winshell-win11-pro")

        outer = QVBoxLayout(self)
        outer.setContentsMargins(28, 28, 28, 28)
        outer.setSpacing(16)

        title = QLabel("Application Center")
        title.setObjectName("PageTitle")
        outer.addWidget(title)

        note = QLabel("Detects real executables inside Windows 11 Pro via qemu-guest-agent before launching.")
        note.setObjectName("MutedText")
        outer.addWidget(note)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        body = QWidget()
        bl = QVBoxLayout(body)
        bl.setSpacing(10)

        for app in db.list_apps():
            card = QFrame()
            card.setObjectName("SurfaceCard")
            row = QHBoxLayout(card)
            row.setContentsMargins(16, 12, 16, 12)

            info = QVBoxLayout()
            info.addWidget(QLabel(f"{app['name']} · {app['category']}"))
            path_lbl = QLabel(app["executable_path"])
            path_lbl.setObjectName("MutedText")
            info.addWidget(path_lbl)
            row.addLayout(info, 1)

            detect_btn = QPushButton("Detect & Launch")
            detect_btn.setObjectName("PrimaryButton")
            detect_btn.clicked.connect(lambda checked=False, a=app: self._detect_and_launch(a))
            row.addWidget(detect_btn)

            if app["id"] != "ms-store":
                open_btn = QPushButton("Official Source")
                open_btn.setObjectName("SecondaryButton")
                url = app["official_url"]
                open_btn.clicked.connect(lambda checked=False, u=url: self._open_verified(u))
                row.addWidget(open_btn)

            bl.addWidget(card)

        bl.addStretch(1)
        scroll.setWidget(body)
        outer.addWidget(scroll, 1)

    def _detect_and_launch(self, app: dict) -> None:
        result = detect_windows_app(
            vm_name=self.vm_name,
            app_id=app["id"],
            configured_path=app["executable_path"],
        )
        if not result.command:
            QMessageBox.warning(self, f"{app['name']} Not Detected", result.diagnostic)
            return
        try:
            subprocess.Popen(result.command, shell=False)
        except Exception as exc:
            QMessageBox.warning(
                self,
                f"Failed to Launch {app['name']}",
                f"{result.diagnostic}\\n\\nLaunch error: {exc}",
            )

    def _open_verified(self, url: str) -> None:
        if not is_verified_official_url(url):
            QMessageBox.warning(self, "Blocked URL", "This URL is not on the verified vendor allowlist.")
            return
        QDesktopServices.openUrl(QUrl(url))
`,

    'ui/settings.py': `"""VM hardware defaults, clipboard policy, and theme controls."""
from __future__ import annotations

from typing import Callable

from PySide6.QtWidgets import (
    QComboBox,
    QFormLayout,
    QFrame,
    QLabel,
    QPushButton,
    QSpinBox,
    QVBoxLayout,
    QWidget,
)

from database.database import WinShellDatabase


class SettingsWidget(QWidget):
    def __init__(self, db: WinShellDatabase, on_theme_toggle: Callable[[], None]) -> None:
        super().__init__()
        self.db = db

        outer = QVBoxLayout(self)
        outer.setContentsMargins(28, 28, 28, 28)
        outer.setSpacing(16)

        title = QLabel("VM Settings & Shared Resources")
        title.setObjectName("PageTitle")
        outer.addWidget(title)

        card = QFrame()
        card.setObjectName("SurfaceCard")
        form = QFormLayout(card)
        form.setContentsMargins(20, 18, 20, 18)
        form.setSpacing(12)

        self.cpu_spin = QSpinBox()
        self.cpu_spin.setRange(2, 64)
        self.cpu_spin.setValue(int(db.get_setting("cpu_cores", "${cfg.cpuCores}")))

        self.ram_spin = QSpinBox()
        self.ram_spin.setRange(4, 256)
        self.ram_spin.setValue(int(db.get_setting("ram_gb", "${cfg.ramGb}")))

        self.clip_combo = QComboBox()
        self.clip_combo.addItems(["bidirectional", "host-to-guest", "guest-to-host", "disabled"])
        self.clip_combo.setCurrentText(db.get_setting("clipboard_mode", "${cfg.clipboardMode}"))

        form.addRow("Allocated CPU cores", self.cpu_spin)
        form.addRow("Allocated RAM (GB)", self.ram_spin)
        form.addRow("Clipboard sharing", self.clip_combo)
        outer.addWidget(card)

        save_btn = QPushButton("Save Defaults to SQLite")
        save_btn.setObjectName("PrimaryButton")
        save_btn.clicked.connect(self._save)
        outer.addWidget(save_btn)

        theme_btn = QPushButton("Switch Dark / Light Mica Theme")
        theme_btn.setObjectName("SecondaryButton")
        theme_btn.clicked.connect(on_theme_toggle)
        outer.addWidget(theme_btn)

        self.saved_label = QLabel("")
        self.saved_label.setObjectName("MutedText")
        outer.addWidget(self.saved_label)
        outer.addStretch(1)

    def _save(self) -> None:
        self.db.set_setting("cpu_cores", str(self.cpu_spin.value()))
        self.db.set_setting("ram_gb", str(self.ram_spin.value()))
        self.db.set_setting("clipboard_mode", self.clip_combo.currentText())
        self.saved_label.setText("Saved successfully.")
`,

    'assets/themes/dark_mica.qss': `QWidget {
    background-color: #1c1f26;
    color: #f4f6fa;
    font-family: "Plus Jakarta Sans", "Ubuntu", sans-serif;
    font-size: 13px;
}
#Sidebar {
    background-color: #242830;
    border-right: 1px solid #373d49;
}
#BrandTitle {
    font-size: 17px;
    font-weight: 700;
}
#PageTitle {
    font-size: 22px;
    font-weight: 700;
}
#MetricValue {
    font-size: 18px;
    font-weight: 600;
}
#MutedText {
    color: #9ba3b4;
    font-size: 12px;
}
#SurfaceCard {
    background-color: #242830;
    border: 1px solid #373d49;
    border-radius: 10px;
}
#NavButton {
    text-align: left;
    padding: 9px 12px;
    border-radius: 6px;
    background: transparent;
    border: none;
    color: #c2c9d6;
}
#NavButton:checked, #NavButton:hover {
    background-color: #2c313b;
    color: #ffffff;
}
#PrimaryButton {
    background-color: #4f8bff;
    color: #ffffff;
    border: none;
    border-radius: 6px;
    padding: 9px 16px;
    font-weight: 600;
}
#SecondaryButton {
    background-color: #2c313b;
    color: #f4f6fa;
    border: 1px solid #373d49;
    border-radius: 6px;
    padding: 8px 14px;
}
`,

    'assets/themes/light_mica.qss': `QWidget {
    background-color: #f3f5f8;
    color: #171b24;
    font-family: "Plus Jakarta Sans", "Ubuntu", sans-serif;
    font-size: 13px;
}
#Sidebar {
    background-color: #ffffff;
    border-right: 1px solid #dce2eb;
}
#BrandTitle {
    font-size: 17px;
    font-weight: 700;
}
#PageTitle {
    font-size: 22px;
    font-weight: 700;
}
#MetricValue {
    font-size: 18px;
    font-weight: 600;
}
#MutedText {
    color: #5b6475;
    font-size: 12px;
}
#SurfaceCard {
    background-color: #ffffff;
    border: 1px solid #dce2eb;
    border-radius: 10px;
}
#NavButton {
    text-align: left;
    padding: 9px 12px;
    border-radius: 6px;
    background: transparent;
    border: none;
    color: #485163;
}
#NavButton:checked, #NavButton:hover {
    background-color: #eaeff5;
    color: #171b24;
}
#PrimaryButton {
    background-color: #2563eb;
    color: #ffffff;
    border: none;
    border-radius: 6px;
    padding: 9px 16px;
    font-weight: 600;
}
#SecondaryButton {
    background-color: #ffffff;
    color: #171b24;
    border: 1px solid #dce2eb;
    border-radius: 6px;
    padding: 8px 14px;
}
`,

    'assets/icons/winshell11.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#1C1F26"/>
  <rect x="14" y="14" width="16" height="16" rx="3" fill="#4F8BFF"/>
  <rect x="34" y="14" width="16" height="16" rx="3" fill="#3B7BFF" fill-opacity="0.82"/>
  <rect x="14" y="34" width="16" height="16" rx="3" fill="#3B7BFF" fill-opacity="0.82"/>
  <rect x="34" y="34" width="16" height="16" rx="3" fill="#2563EB" fill-opacity="0.68"/>
</svg>
`,
  };
}
