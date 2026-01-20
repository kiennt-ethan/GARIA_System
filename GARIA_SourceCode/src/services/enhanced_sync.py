import os
import time
import logging
from pathlib import Path
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from llama_index.core import VectorStoreIndex, Settings

# Import từ SRC Core
from src.core.config import DATA_PATH, SUPPORTED_EXTENSIONS
from src.core.data_loader import AdvancedDataLoader 
from src.core.vector_store import VectorStore
from src.core.source_manager import SourceManager

logger = logging.getLogger(__name__)

class DebouncedEventHandler(FileSystemEventHandler):
    """
    Xử lý sự kiện file system với cơ chế Debounce.
    Giúp tránh việc AI bị spam khi người dùng copy paste nhiều file cùng lúc.
    """
    def __init__(self, service):
        self.service = service
        self.last_modified = {}
        self.debounce_seconds = 2

    def on_created(self, event):
        if not event.is_directory:
            self._process(event.src_path)

    def on_modified(self, event):
        if not event.is_directory:
            self._process(event.src_path)

    def _process(self, file_path):
        filename = os.path.basename(file_path)
        
        # Bỏ qua file tạm của Word (~$...) hoặc file ẩn
        if filename.startswith("~$") or filename.startswith("."):
            return

        # Kiểm tra đuôi file hợp lệ
        if not any(file_path.endswith(ext) for ext in SUPPORTED_EXTENSIONS):
            return

        current_time = time.time()
        # Debounce: Nếu file vừa xử lý cách đây < 2s thì bỏ qua
        if file_path in self.last_modified:
            if current_time - self.last_modified[file_path] < self.debounce_seconds:
                return
        
        self.last_modified[file_path] = current_time
        logger.info(f"🔄 Phát hiện thay đổi file (Watcher): {os.path.basename(file_path)}")
        self.service._index_file(Path(file_path))

class EnhancedSyncService:
    def __init__(self, vector_store: VectorStore):
        self.vector_store_wrapper = vector_store
        self.data_loader = AdvancedDataLoader()
        
        # Khởi tạo SourceManager
        self.source_manager = SourceManager()
        
        # Cấu hình Watcher
        self.observer = Observer()
        self.handler = DebouncedEventHandler(self)
        self.is_running = False

    # =========================================================================
    # 👇 [FIX LỖI] THÊM HÀM NÀY ĐỂ API GỌI ĐƯỢC
    # =========================================================================
    async def process_file(self, file_path: str):
        """
        Hàm public để API gọi khi upload file xong.
        Nó sẽ kích hoạt logic index file.
        """
        try:
            logger.info(f"⚙️ API Triggered processing: {os.path.basename(file_path)}")
            path_obj = Path(file_path)
            
            if not path_obj.exists():
                logger.error(f"❌ File không tồn tại: {file_path}")
                return False

            # Gọi logic index thực sự (đồng bộ)
            self._index_file(path_obj)
            return True
            
        except Exception as e:
            logger.error(f"❌ Lỗi trong process_file: {e}")
            raise e

    # =========================================================================

    def initial_sync(self):
        """
        Quét và Index file từ TẤT CẢ các nguồn (Data gốc + Folder mount thêm).
        """
        logger.info("📥 BẮT ĐẦU ĐỒNG BỘ DỮ LIỆU ĐA NGUỒN...")
        
        Settings.embed_model = self.vector_store_wrapper.embed_model
        Settings.llm = None 

        # Đảm bảo folder gốc luôn tồn tại
        if not DATA_PATH.exists():
            DATA_PATH.mkdir(parents=True)

        try:
            # Xóa sạch DB cũ để tránh rác (Option)
            if hasattr(self.vector_store_wrapper, 'clear_collection'):
                self.vector_store_wrapper.clear_collection()
            
            # Lặp qua tất cả các nguồn dữ liệu
            all_sources = self.source_manager.get_all_sources()
            total_docs = 0
            
            for source_path in all_sources:
                logger.info(f"📂 Đang quét nguồn: {source_path}")
                
                # Load documents từ nguồn này
                documents = self.data_loader.load_data(source_path)
                
                if documents:
                    # Index ngay lập tức
                    storage_context = self.vector_store_wrapper.get_storage_context()
                    VectorStoreIndex.from_documents(
                        documents, 
                        storage_context=storage_context,
                        show_progress=True
                    )
                    total_docs += len(documents)
                    logger.info(f"   -> Đã nạp {len(documents)} chunks từ {os.path.basename(source_path)}")
            
            if total_docs == 0:
                logger.warning("🚫 Không tìm thấy dữ liệu nào từ các nguồn.")
            else:
                logger.info(f"✅ ĐỒNG BỘ HOÀN TẤT! Tổng cộng {total_docs} chunks.")
        
        except Exception as e:
            logger.error(f"❌ LỖI INITIAL SYNC: {e}")
            import traceback
            traceback.print_exc()

        self.start_watching()

    def start_watching(self):
        """Bắt đầu theo dõi TẤT CẢ các thư mục trong danh sách"""
        if not self.is_running:
            try:
                all_sources = self.source_manager.get_all_sources()
                for path in all_sources:
                    if os.path.exists(path):
                        # Schedule cho từng folder
                        self.observer.schedule(self.handler, str(path), recursive=False)
                        logger.info(f"👀 Đang theo dõi: {path}")
                
                self.observer.start()
                self.is_running = True
            except Exception as e:
                logger.warning(f"⚠️ Không thể khởi động File Watcher: {e}")

    def stop_watching(self):
        if self.is_running:
            self.observer.stop()
            self.observer.join()
            self.is_running = False

    def _index_file(self, file_path: Path):
        """
        Xử lý index 1 file cụ thể (Incremental Update).
        Logic: XÓA CŨ -> THÊM MỚI (Upsert)
        """
        try:
            filename = file_path.name
            logger.info(f"⏳ Đang cập nhật index cho: {filename}...")
            
            # Ép dùng model chuẩn
            Settings.embed_model = self.vector_store_wrapper.embed_model
            
            # [BƯỚC 1: QUAN TRỌNG] Xóa dữ liệu cũ của file này trong DB
            if hasattr(self.vector_store_wrapper, 'delete_file'):
                self.vector_store_wrapper.delete_file(filename)
            
            # BƯỚC 2: Đọc nội dung mới
            # Hàm này cần đảm bảo file không rỗng trước khi xử lý
            documents = self.data_loader._process_file(str(file_path))
            
            if not documents:
                logger.warning(f"⚠️ Không đọc được nội dung file (hoặc file rỗng): {filename}")
                return

            # BƯỚC 3: Insert dữ liệu mới vào Vector Store
            storage_context = self.vector_store_wrapper.get_storage_context()
            
            VectorStoreIndex.from_documents(
                documents, 
                storage_context=storage_context
            )
            
            logger.info(f"✅ Đã cập nhật xong: {filename} (+{len(documents)} chunks)")
            
        except Exception as e:
            logger.error(f"❌ Lỗi Index file lẻ {file_path.name}: {e}")