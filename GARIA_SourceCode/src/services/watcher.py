import time
import logging
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from pathlib import Path

logger = logging.getLogger(__name__)

class StatusChangeHandler(FileSystemEventHandler):
    """Chỉ dùng để bật cờ báo hiệu cho Frontend biết có file mới"""
    def __init__(self, callback):
        self.callback = callback
        self.last_trigger = 0

    def on_any_event(self, event):
        if event.is_directory: return
        # Debounce 2s
        if time.time() - self.last_trigger > 2:
            # Chỉ log, không làm gì nặng
            # logger.info(f"👀 UI Watcher detected change: {Path(event.src_path).name}")
            self.callback()
            self.last_trigger = time.time()

class FileWatcherService:
    def __init__(self, data_path):
        self.data_path = data_path
        self.observer = Observer()
        self.needs_rebuild = False # Cờ báo hiệu cho UI hiện nút "Cập nhật" (nếu cần)

    def start(self):
        # Lưu ý: EnhancedSyncService cũng đang watch folder này.
        # Để tránh conflict, Watcher này chỉ dùng để update biến needs_rebuild cho UI thôi.
        event_handler = StatusChangeHandler(self.set_dirty)
        try:
            self.observer.schedule(event_handler, str(self.data_path), recursive=True)
            self.observer.start()
            logger.info("👀 UI Status Watcher Started.")
        except Exception as e:
            logger.warning(f"⚠️ UI Watcher failed to start: {e}")

    def stop(self):
        if self.observer.is_alive():
            self.observer.stop()
            self.observer.join()

    def set_dirty(self):
        self.needs_rebuild = True

    def check_status(self):
        """Frontend gọi hàm này để xem có cần refresh list file không"""
        return self.needs_rebuild

    def clear_status(self):
        self.needs_rebuild = False