import json
import os
import logging
from pathlib import Path
from typing import List, Set

# Import config để lấy đường dẫn chuẩn
from src.core.config import DATA_PATH, DB_PATH

logger = logging.getLogger(__name__)

class SourceManager:
    """
    Quản lý danh sách các thư mục dữ liệu (Data Sources).
    - Mặc định luôn bao gồm DATA_PATH (thư mục 'data/' nội bộ).
    - Cho phép thêm/xóa các thư mục bên ngoài (External Mounts).
    - Lưu cấu hình vào file JSON để persistence (bền vững).
    """

    def __init__(self):
        # File lưu cấu hình sources nằm trong folder db/
        self.config_file = DB_PATH / "sources.json"
        self.sources: Set[str] = set()
        self.load_sources()

    def load_sources(self):
        """Đọc danh sách thư mục từ file JSON."""
        self.sources.clear()
        
        # 1. Luôn thêm thư mục gốc data/
        self.sources.add(str(DATA_PATH.resolve()))

        # 2. Đọc thêm từ file config (nếu có)
        if self.config_file.exists():
            try:
                with open(self.config_file, 'r', encoding='utf-8') as f:
                    saved_sources = json.load(f)
                    if isinstance(saved_sources, list):
                        for path in saved_sources:
                            if os.path.exists(path) and os.path.isdir(path):
                                # Chuẩn hóa đường dẫn (resolve) để tránh trùng lặp
                                self.sources.add(str(Path(path).resolve()))
            except Exception as e:
                logger.error(f"❌ Lỗi đọc file sources.json: {e}")

        logger.info(f"📂 Đã tải {len(self.sources)} nguồn dữ liệu.")

    def save_sources(self):
        """Lưu danh sách thư mục (trừ DATA_PATH mặc định) vào JSON."""
        try:
            # Chỉ lưu các thư mục bên ngoài (External)
            external_sources = [
                s for s in self.sources 
                if s != str(DATA_PATH.resolve())
            ]
            
            with open(self.config_file, 'w', encoding='utf-8') as f:
                json.dump(external_sources, f, ensure_ascii=False, indent=2)
            
            logger.info("💾 Đã lưu cấu hình sources.json")
        except Exception as e:
            logger.error(f"❌ Lỗi lưu file sources.json: {e}")

    def add_source(self, path_str: str) -> dict:
        """Thêm một thư mục mới vào danh sách theo dõi."""
        path = Path(path_str).resolve()
        path_str = str(path)

        # 1. Kiểm tra tồn tại
        if not path.exists() or not path.is_dir():
            return {"status": "error", "message": "Đường dẫn không tồn tại hoặc không phải thư mục."}

        # 2. Kiểm tra trùng lặp
        if path_str in self.sources:
            return {"status": "warning", "message": "Thư mục này đã được thêm từ trước."}

        # 3. Thêm và lưu
        self.sources.add(path_str)
        self.save_sources()
        logger.info(f"➕ Đã thêm nguồn dữ liệu mới: {path_str}")
        
        return {"status": "success", "message": f"Đã thêm: {path_str}", "path": path_str}

    def remove_source(self, path_str: str) -> dict:
        """Hủy theo dõi một thư mục."""
        path = Path(path_str).resolve()
        path_str = str(path)

        # Không cho phép xóa thư mục gốc data/
        if path_str == str(DATA_PATH.resolve()):
            return {"status": "error", "message": "Không thể xóa thư mục dữ liệu gốc (Default Data)."}

        if path_str in self.sources:
            self.sources.remove(path_str)
            self.save_sources()
            logger.info(f"➖ Đã xóa nguồn dữ liệu: {path_str}")
            return {"status": "success", "message": f"Đã xóa: {path_str}"}
        
        return {"status": "error", "message": "Thư mục không có trong danh sách."}

    def get_all_sources(self) -> List[str]:
        """Trả về danh sách tất cả các nguồn (List để dễ iterate)."""
        return list(self.sources)