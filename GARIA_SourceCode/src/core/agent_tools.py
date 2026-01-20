import os
import platform
import subprocess
import logging
import webbrowser # <--- Thêm thư viện mở Web
from pathlib import Path
from typing import List

# Import SourceManager để quét toàn bộ dữ liệu đang có
from src.core.source_manager import SourceManager

logger = logging.getLogger(__name__)

class AgentTools:
    def __init__(self):
        self.source_manager = SourceManager()

    def find_file_location(self, keyword: str) -> str:
        """
        Tìm kiếm vị trí file trên máy tính (Quét đệ quy trong các thư mục data).
        Bỏ qua các file tạm của Word (~$).
        """
        # Làm sạch keyword
        keyword = keyword.strip().replace('"', '').replace("'", "")
        logger.info(f"🕵️ Agent đang tìm file với từ khóa: {keyword}")
        
        found_files = []
        all_sources = self.source_manager.get_all_sources()
        
        keyword_lower = keyword.lower()
        
        for source_path in all_sources:
            path_obj = Path(source_path)
            if not path_obj.exists(): continue
            
            try:
                # Quét đệ quy toàn bộ thư mục
                for file_path in path_obj.rglob("*"):
                    if file_path.is_file():
                        filename = file_path.name
                        
                        # [QUAN TRỌNG] Bỏ qua file tạm Word (~$) và file hệ thống (.)
                        if filename.startswith("~$") or filename.startswith("."):
                            continue
                            
                        if keyword_lower in filename.lower():
                            # Lưu đường dẫn tuyệt đối
                            found_files.append(str(file_path.resolve()))
            except Exception as e:
                logger.warning(f"Lỗi quét thư mục {source_path}: {e}")

        if not found_files:
            return f"Không tìm thấy file nào chứa từ khóa '{keyword}'."
        
        # Trả về danh sách file (Mỗi dòng một file để Agent dễ đọc)
        result_text = "Tìm thấy các file sau:\n" + "\n".join([f"- {f}" for f in found_files])
        return result_text

    def open_file_on_device(self, path_or_name: str) -> str:
        """
        Mở file (Local) hoặc URL (Web).
        Tự động tìm kiếm nếu input chỉ là tên file.
        """
        # 1. Làm sạch input
        target = path_or_name.strip().replace('"', '').replace("'", "")
        logger.info(f"📂 Agent đang cố mở: {target}")

        try:
            # 2. Nếu là URL Web -> Mở trình duyệt
            if target.startswith(("http://", "https://")):
                webbrowser.open(target)
                return f"Đã mở liên kết web: {target}"

            # 3. Nếu đường dẫn chưa tồn tại -> Thử tìm kiếm
            if not os.path.exists(target):
                logger.info("⚠️ Đường dẫn chưa chính xác, đang thử tìm kiếm file...")
                search_result = self.find_file_location(target)
                
                if "Không tìm thấy" in search_result:
                    return f"Không thể mở vì không tìm thấy file: {target}"
                
                # Lấy file đầu tiên tìm được
                # Format trả về của find_file là: "- đường_dẫn"
                lines = search_result.split('\n')
                for line in lines:
                    if line.strip().startswith("- "):
                        target = line.strip()[2:].strip() # Cắt bỏ "- "
                        break
            
            # 4. Kiểm tra lại lần cuối trước khi mở
            if not os.path.exists(target):
                return f"Lỗi: Đường dẫn '{target}' không tồn tại."

            # 5. Thực hiện lệnh mở file theo Hệ điều hành
            if platform.system() == "Windows":
                os.startfile(target)
            elif platform.system() == "Darwin": # MacOS
                subprocess.Popen(["open", target])
            else: # Linux
                subprocess.Popen(["xdg-open", target])
            
            return f"Đã mở file thành công: {target}"

        except Exception as e:
            logger.error(f"❌ Lỗi Open File: {e}")
            return f"Gặp lỗi khi mở file: {str(e)}"