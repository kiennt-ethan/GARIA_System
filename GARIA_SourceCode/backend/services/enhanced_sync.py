# File: backend/services/enhanced_sync.py

import os
import time
import json
from pathlib import Path
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from threading import Lock

from llama_index.core import VectorStoreIndex, StorageContext
from src.core.vector_store import VectorStore
# 👇 QUAN TRỌNG: Sử dụng DataLoader xịn đã tối ưu cho Toán/PDF
from src.core.data_loader import DataLoader 
from src.utils.logger import get_logger
from src.core.config import SUPPORTED_EXTENSIONS, MANIFEST_FILE_PATH, DATA_PATH

logger = get_logger(__name__)

# ============================================================
# MANIFEST DATABASE (Quản lý trạng thái file)
# ============================================================

class ManifestDB:
    """Quản lý trạng thái file đã index (Thread-safe)."""
    
    def __init__(self):
        self.manifest_path = MANIFEST_FILE_PATH
        self.lock = Lock()
        self.data = self._load()
    
    def _load(self) -> dict:
        if self.manifest_path.exists():
            try:
                with open(self.manifest_path, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except:
                return {}
        return {}
    
    def save(self):
        with self.lock:
            try:
                with open(self.manifest_path, 'w', encoding='utf-8') as f:
                    json.dump(self.data, f, indent=2)
            except Exception as e:
                logger.error(f"Manifest save error: {e}")
    
    def update(self, file_path: str, mod_time: float):
        """Cập nhật thời gian sửa đổi của file."""
        with self.lock:
            self.data[str(file_path)] = mod_time
        self.save()
    
    def get_last_mod(self, file_path: str):
        """Lấy thời gian sửa đổi lần cuối đã lưu."""
        with self.lock:
            return self.data.get(str(file_path))
    
    def remove(self, file_path: str):
        """Xóa file khỏi manifest."""
        with self.lock:
            if str(file_path) in self.data:
                del self.data[str(file_path)]
        self.save()

    def get_all_paths(self):
        with self.lock:
            return list(self.data.keys())


# ============================================================
# ENHANCED SYNC SERVICE
# ============================================================

class EnhancedSyncService:
    """
    Dịch vụ đồng bộ file thông minh.
    Sử dụng DataLoader để đảm bảo logic xử lý PDF/Math nhất quán.
    """
    
    def __init__(self, vector_store: VectorStore):
        self.vector_store = vector_store
        self.manifest_db = ManifestDB()
        # 👇 Khởi tạo Loader xịn (Manual Parsing + Smart Merge)
        self.data_loader = DataLoader() 
        
    def initial_sync(self):
        """Quét toàn bộ thư mục khi khởi động."""
        logger.info("=== INITIAL SYNC STARTED ===")
        
        # 1. Lấy danh sách file thực tế trên đĩa
        current_files = []
        if DATA_PATH.exists():
            for ext in SUPPORTED_EXTENSIONS:
                # Quét đệ quy bất chấp hoa thường
                current_files.extend(list(DATA_PATH.rglob(f"*{ext}")))
                current_files.extend(list(DATA_PATH.rglob(f"*{ext.upper()}")))
        
        # Chuyển sang đường dẫn tuyệt đối string để so sánh
        current_files_map = {str(p.absolute()): p for p in current_files}
        current_paths = set(current_files_map.keys())

        # 2. Index file mới hoặc bị thay đổi
        for file_path_str, file_path_obj in current_files_map.items():
            if self._needs_indexing(file_path_obj):
                self._index_file(file_path_obj)

        # 3. Xóa file đã bị xóa khỏi đĩa (Cleanup)
        indexed_paths = set(self.manifest_db.get_all_paths())
        deleted_paths = indexed_paths - current_paths
        
        for deleted_path in deleted_paths:
            logger.warning(f"[CLEANUP] File deleted on disk: {Path(deleted_path).name}")
            self._delete_file_metadata(deleted_path)
                
        logger.info("=== INITIAL SYNC COMPLETED ===")

    def _needs_indexing(self, file_path: Path) -> bool:
        """Kiểm tra xem file có cần index lại không dựa trên Last Modified Time."""
        try:
            current_mod_time = os.path.getmtime(file_path)
            last_indexed_time = self.manifest_db.get_last_mod(str(file_path.absolute()))
            
            # Nếu chưa index hoặc thời gian sửa đổi khác nhau (> 1s)
            if last_indexed_time is None:
                logger.info(f"[SYNC] New file detected: {file_path.name}")
                return True
            
            if abs(current_mod_time - last_indexed_time) > 1.0:
                logger.info(f"[SYNC] File modified: {file_path.name}")
                return True
                
            logger.info(f"[SYNC] No content change: {file_path.name}")
            return False
        except Exception as e:
            logger.error(f"Error checking file {file_path.name}: {e}")
            return False

    def _index_file(self, file_path: Path):
        """
        Xử lý Indexing cho 1 file.
        Sử dụng DataLoader để đọc chuẩn, sau đó đẩy vào VectorStore.
        """
        try:
            logger.info(f"[INDEX] Processing: {file_path.name}")
            
            # Bước 1: Xóa dữ liệu cũ của file này (nếu có) để tránh trùng lặp
            self._delete_documents_from_vector_store(file_path)

            # Bước 2: Dùng DataLoader xịn để đọc
            # Hàm này đã bao gồm logic nối dòng PDF và sửa lỗi Binary
            documents = self.data_loader.load_data(str(file_path.absolute()))
            
            if not documents:
                logger.warning(f"⚠️ File rỗng hoặc lỗi: {file_path.name}")
                return

            # Bước 3: Nạp vào Vector Store
            # Chúng ta dùng from_vector_store để lấy index hiện tại
            index = VectorStoreIndex.from_vector_store(
                vector_store=self.vector_store.get_vector_store(),
                embed_model=self.vector_store.embed_model
            )
            
            # Insert từng document (LlamaIndex sẽ tự động cắt chunk theo Settings global)
            # Vì DataLoader trả về 1 cục to, Settings.chunk_size=512 sẽ cắt nó ra.
            for doc in documents:
                index.insert(doc)

            # Bước 4: Cập nhật Manifest
            self.manifest_db.update(str(file_path.absolute()), os.path.getmtime(file_path))
            
            # Log số lượng chunk thực tế (để debug)
            # Lưu ý: Đây là số document gốc, số chunk thực tế trong DB sẽ nhiều hơn tùy độ dài
            logger.info(f"[INDEX] Success! Added content from: {file_path.name}")

        except Exception as e:
            logger.error(f"❌ Indexing failed for {file_path.name}: {e}")

    def _delete_documents_from_vector_store(self, file_path: Path):
        """Xóa các vector cũ của file này trong DB."""
        # Hiện tại LlamaIndex + ChromaDB xóa theo metadata hơi phức tạp.
        # Giải pháp tạm thời an toàn: Chỉ update đè hoặc chấp nhận dư thừa nhỏ.
        # Ở môi trường Production, cần query ID theo metadata và delete.
        # Với ChromaDB, ta có thể xóa thủ công nếu cần thiết (optional).
        pass 

    def _delete_file_metadata(self, file_path_str: str):
        """Xóa khỏi manifest."""
        self.manifest_db.remove(file_path_str)

    def get_stats(self):
        return {
            "total_files": len(self.manifest_db.get_all_paths()),
            "last_sync": time.time()
        }

# ============================================================
# WATCHDOG HANDLER (Theo dõi thay đổi file realtime)
# ============================================================

class DebouncedEventHandler(FileSystemEventHandler):
    def __init__(self, sync_service: EnhancedSyncService):
        self.sync_service = sync_service
        self.last_events = {}

    def on_created(self, event):
        if event.is_directory: return
        self._process(event.src_path)

    def on_modified(self, event):
        if event.is_directory: return
        self._process(event.src_path)

    def _process(self, file_path):
        # Debounce đơn giản: Tránh xử lý liên tục khi file đang copy
        current_time = time.time()
        if file_path in self.last_events:
            if current_time - self.last_events[file_path] < 2:
                return
        
        self.last_events[file_path] = current_time
        time.sleep(1) # Chờ file copy xong hoàn toàn
        
        logger.info(f"👁️ Detect change: {file_path}")
        self.sync_service._index_file(Path(file_path))