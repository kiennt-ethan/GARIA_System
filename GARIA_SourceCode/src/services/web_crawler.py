import os
import re
import logging
import time
from pathlib import Path
import trafilatura
from urllib.parse import urlparse

# Import DATA_PATH từ config
from src.core.config import DATA_PATH

logger = logging.getLogger(__name__)

class WebCrawlerService:
    def __init__(self):
        pass

    def _sanitize_filename(self, title: str) -> str:
        """Làm sạch tiêu đề để dùng làm tên file an toàn"""
        # Loại bỏ ký tự đặc biệt không được phép trong hệ điều hành
        clean_name = re.sub(r'[\\/*?:"<>|]', "", title)
        # Rút gọn độ dài, xóa khoảng trắng thừa và ký tự xuống dòng
        clean_name = clean_name.replace('\n', ' ').replace('\r', '').strip()
        return clean_name[:100].strip()

    def crawl_and_save(self, url: str) -> dict:
        """
        Tải nội dung từ URL, trích xuất văn bản chính và lưu thành file Markdown.
        """
        logger.info(f"🕷️ Đang Crawl URL: {url}")
        
        try:
            # 1. Tải HTML
            downloaded = trafilatura.fetch_url(url)
            
            if not downloaded:
                raise ValueError("Không thể tải nội dung từ URL này (Có thể bị chặn hoặc Link chết).")

            # 2. Trích xuất nội dung chính (Bỏ menu, quảng cáo, footer...)
            content = trafilatura.extract(
                downloaded, 
                include_comments=False, 
                include_tables=True,
                include_images=False,
                output_format='markdown' # Xuất ra Markdown
            )

            if not content:
                raise ValueError("Không tìm thấy nội dung bài viết (Trang web có thể dùng JS quá nặng hoặc chặn bot).")

            # 3. Trích xuất Metadata (Tiêu đề, ngày tháng...)
            metadata = trafilatura.extract_metadata(downloaded)
            title = metadata.title if (metadata and metadata.title) else "Web_Import"
            
            # Tạo nội dung file Markdown (Dùng \n để tránh lỗi thụt đầu dòng)
            final_content = (
                f"# {title}\n\n"
                f"**Nguồn:** {url}\n"
                f"**Ngày trích xuất:** {time.strftime('%Y-%m-%d %H:%M:%S')}\n"
                f"---\n\n"
                f"{content}"
            )
            
            # 4. Lưu file vào folder DATA
            safe_name = self._sanitize_filename(title)
            # Nếu tên file rỗng sau khi sanitize (ví dụ toàn ký tự đặc biệt), đặt tên mặc định
            if not safe_name: safe_name = "Untitled_Web_Import"
            
            file_path = DATA_PATH / f"{safe_name}.md"
            
            # Xử lý trùng tên (thêm số đếm)
            counter = 1
            while file_path.exists():
                file_path = DATA_PATH / f"{safe_name}_{counter}.md"
                counter += 1

            with open(file_path, "w", encoding="utf-8") as f:
                f.write(final_content)

            logger.info(f"✅ Đã lưu nội dung Web vào: {file_path.name}")
            
            return {
                "status": "success",
                "filename": file_path.name,
                "title": title,
                "path": str(file_path)
            }

        except Exception as e:
            logger.error(f"❌ Crawl Error: {e}")
            raise e